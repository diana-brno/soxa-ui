import assert from 'node:assert/strict'

export async function exercise(browser, url, name, ssr) {
	const page = await browser.newPage()
	page.setDefaultTimeout(5000)
	const errors = []
	page.on('pageerror', (error) => errors.push(error.message))
	page.on('console', (message) => {
		if (['error', 'warning'].includes(message.type())) errors.push(message.text())
	})

	try {
		if (ssr) {
			const raw = await browser.newPage({ javaScriptEnabled: false })
			try {
				await raw.goto(url)
				assert.equal(await raw.locator('output').textContent(), 'week|0|2026-11-14')
				assert.equal(await raw.locator('.so-select').count(), 1)
			} finally {
				await raw.close()
			}
		}

		for (const rtl of [false, true]) {
			await page.setViewportSize({ width: rtl ? 360 : 1024, height: 820 })
			await page.goto(url, { waitUntil: 'networkidle' })
			await page.evaluate((dir) => (document.documentElement.dir = dir), rtl ? 'rtl' : 'ltr')

			const toggle = page.getByRole('button', { name: 'Toggle' })
			const select = page.getByRole('combobox', { name: 'Period' })
			const values = page.locator('output')
			const month = page.getByRole('option', { name: 'Month' })
			const calendar = page.locator('.so-calendar')
			const open = page.locator('.so-date-picker button').last()
			const key = (value) => page.keyboard.press(value)

			assert.equal(await values.textContent(), 'week|0|2026-11-14')
			if (['vue', 'nuxt'].includes(name))
				assert.equal(await page.locator('pre').textContent(), '8,13')

			await toggle.focus()
			await key('Tab')
			assert.ok(await select.evaluate((el) => el === document.activeElement))
			await key('ArrowDown')
			await month.waitFor()
			await key('End')
			await key('Enter')
			await month.waitFor({ state: 'hidden' })
			await values.filter({ hasText: 'month|1|2026-11-14' }).waitFor()
			assert.equal(await values.textContent(), 'month|1|2026-11-14')
			if (['vue', 'nuxt'].includes(name))
				assert.equal(await page.locator('pre').textContent(), '8,13,21')

			await select.click()
			await month.waitFor()
			await key('Escape')
			await month.waitFor({ state: 'hidden' })

			await toggle.click()
			await select.waitFor({ state: 'detached' })
			await toggle.click()
			await select.click()
			await page.getByRole('option', { name: 'Week' }).click()
			await month.waitFor({ state: 'hidden' })
			await values.filter({ hasText: 'week|2|2026-11-14' }).waitFor()
			assert.equal(await values.textContent(), 'week|2|2026-11-14')

			await open.click()
			await calendar.waitFor()

			// The panel can transfer focus again at the end of its opening transition.
			await calendar.evaluate(async (el) => {
				await new Promise(requestAnimationFrame)
				const transitions =
					el.closest('.so-date-picker__panel')?.getAnimations({ subtree: true }) ?? []
				await Promise.allSettled(
					transitions
						.filter((a) => a.effect.getTiming().iterations !== Infinity)
						.map((a) => a.finished),
				)
			})

			await page
				.getByRole('gridcell', { name: 'Saturday, November 14, 2026' })
				.and(page.locator(':focus'))
				.waitFor()

			await key('ArrowRight')
			const target = rtl ? 'Friday, November 13, 2026' : 'Sunday, November 15, 2026'
			await page.getByRole('gridcell', { name: target }).and(page.locator(':focus')).waitFor()

			await key('Enter')
			await calendar.waitFor({ state: 'hidden' })

			const expected = rtl ? 'week|2|2026-11-13' : 'week|2|2026-11-15'
			await values.filter({ hasText: expected }).waitFor()
			assert.equal(await values.textContent(), expected)

			await open.click()
			await calendar.waitFor()
			await key('Escape')
			await calendar.waitFor({ state: 'hidden' })
			assert.equal(await values.textContent(), expected)
		}
		assert.deepEqual(errors, [])
	} catch (error) {
		console.error(
			errors,
			await page.evaluate(() => ({
				values: document.querySelector('output')?.textContent,
				focus: document.activeElement?.outerHTML.slice(0, 250),
				direction: document.documentElement.dir,
			})),
		)
		throw error
	} finally {
		await page.close()
	}
}
