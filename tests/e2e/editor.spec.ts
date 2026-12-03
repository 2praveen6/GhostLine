import { test, expect } from '@playwright/test'

test.describe('GhostLine Editor', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173')
  })

  test('page loads with toolbar visible', async ({ page }) => {
    await expect(page.getByRole('button', { name: '+ Node' })).toBeVisible()
  })

  test('loading a built-in scenario populates the canvas', async ({ page }) => {
    const select = page.locator('select').first()
    await select.selectOption({ label: 'Star (5 leaves)' })
    // After loading, there should be React Flow nodes rendered
    await expect(page.locator('.react-flow__node')).toHaveCount(6)
  })

  test('reset clears the graph', async ({ page }) => {
    const select = page.locator('select').first()
    await select.selectOption({ label: 'Star (5 leaves)' })
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(page.locator('.react-flow__node')).toHaveCount(0)
  })
})
