import { test, expect } from '@playwright/test';

test.describe('Deal Management E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('[name="email"]', 'test@example.com');
    await page.fill('[name="password"]', 'testpassword');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
  });

  test('should create a new deal and move it through pipeline', async ({ page }) => {
    // Navigate to CRM page
    await page.click('text=CRM');
    await page.waitForURL('/crm');

    // Click "Create Deal" button
    await page.click('button:has-text("Create Deal")');

    // Fill in deal form
    await page.fill('[name="title"]', 'E2E Test Deal');
    await page.fill('[name="amount"]', '15000');
    await page.selectOption('[name="stage"]', 'prospecting');
    await page.fill('[name="probability"]', '20');
    await page.fill('[name="expected_close_date"]', '2024-12-31');

    // Select a lead
    await page.click('[data-testid="lead-select"]');
    await page.click('text=Test Lead');

    // Submit form
    await page.click('button[type="submit"]');

    // Verify deal was created
    await expect(page.locator('text=E2E Test Deal')).toBeVisible();
    await expect(page.locator('text=$15,000')).toBeVisible();

    // Move deal to next stage
    await page.click('[data-testid="deal-card-E2E Test Deal"] button:has-text("Move to Proposal")');
    await expect(page.locator('text=Deal moved to Proposal stage')).toBeVisible();

    // Update probability
    await page.click('[data-testid="deal-card-E2E Test Deal"] button:has-text("Edit")');
    await page.fill('[name="probability"]', '50');
    await page.click('button:has-text("Save")');

    // Verify probability updated
    await expect(page.locator('[data-testid="deal-card-E2E Test Deal"]')).toContainText('50%');
  });

  test('should filter deals by stage', async ({ page }) => {
    // Navigate to CRM page
    await page.click('text=CRM');
    await page.waitForURL('/crm');

    // Create deals in different stages
    await createDeal(page, 'Prospecting Deal', 10000, 'prospecting', 20);
    await page.click('button:has-text("Close")');

    await createDeal(page, 'Proposal Deal', 20000, 'proposal', 50);
    await page.click('button:has-text("Close")');

    await createDeal(page, 'Negotiation Deal', 30000, 'negotiation', 75);
    await page.click('button:has-text("Close")');

    // Filter by stage
    await page.click('[data-testid="stage-filter"]');
    await page.click('text=Proposal');

    // Verify only proposal deals are shown
    await expect(page.locator('text=Proposal Deal')).toBeVisible();
    await expect(page.locator('text=Prospecting Deal')).not.toBeVisible();
    await expect(page.locator('text=Negotiation Deal')).not.toBeVisible();

    // Clear filter
    await page.click('[data-testid="stage-filter"]');
    await page.click('text=All Stages');

    // Verify all deals are shown
    await expect(page.locator('text=Prospecting Deal')).toBeVisible();
    await expect(page.locator('text=Proposal Deal')).toBeVisible();
    await expect(page.locator('text=Negotiation Deal')).toBeVisible();
  });

  test('should search deals by title', async ({ page }) => {
    // Navigate to CRM page
    await page.click('text=CRM');
    await page.waitForURL('/crm');

    // Create deals
    await createDeal(page, 'Enterprise Deal A', 50000, 'proposal', 60);
    await page.click('button:has-text("Close")');

    await createDeal(page, 'SMB Deal B', 10000, 'prospecting', 25);
    await page.click('button:has-text("Close")');

    await createDeal(page, 'Enterprise Deal C', 75000, 'negotiation', 80);
    await page.click('button:has-text("Close")');

    // Search for "Enterprise"
    await page.fill('[data-testid="deal-search"]', 'Enterprise');

    // Verify only Enterprise deals are shown
    await expect(page.locator('text=Enterprise Deal A')).toBeVisible();
    await expect(page.locator('text=Enterprise Deal C')).toBeVisible();
    await expect(page.locator('text=SMB Deal B')).not.toBeVisible();

    // Clear search
    await page.fill('[data-testid="deal-search"]', '');

    // Verify all deals are shown
    await expect(page.locator('text=Enterprise Deal A')).toBeVisible();
    await expect(page.locator('text=Enterprise Deal C')).toBeVisible();
    await expect(page.locator('text=SMB Deal B')).toBeVisible();
  });

  test('should view deal details and activity log', async ({ page }) => {
    // Create a deal
    await page.click('text=CRM');
    await page.waitForURL('/crm');
    await createDeal(page, 'Detail Test Deal', 25000, 'proposal', 50);
    await page.click('button:has-text("Close")');

    // Click on deal to view details
    await page.click('[data-testid="deal-card-Detail Test Deal"]');

    // Verify deal details page
    await expect(page.locator('h1:has-text("Detail Test Deal")')).toBeVisible();
    await expect(page.locator('text=$25,000')).toBeVisible();
    await expect(page.locator('text=Proposal')).toBeVisible();
    await expect(page.locator('text=50%')).toBeVisible();

    // Verify activity log is shown
    await expect(page.locator('text=Activity Log')).toBeVisible();
    await expect(page.locator('text=Deal created')).toBeVisible();

    // Update deal
    await page.click('button:has-text("Update Stage")');
    await page.selectOption('[name="stage"]', 'negotiation');
    await page.click('button:has-text("Save")');

    // Verify activity logged
    await expect(page.locator('text=Stage updated to Negotiation')).toBeVisible();
  });

  test('should convert lead to deal', async ({ page }) => {
    // Navigate to Leads page
    await page.click('text=Leads');
    await page.waitForURL('/leads');

    // Find a lead and convert it
    await page.click('[data-testid="lead-card-Test Lead"] button:has-text("Convert to Deal")');

    // Fill in deal form
    await page.fill('[name="title"]', 'Converted Deal from Lead');
    await page.fill('[name="amount"]', '30000');
    await page.selectOption('[name="stage"]', 'prospecting');
    await page.fill('[name="probability"]', '30');

    // Submit
    await page.click('button[type="submit"]');

    // Verify deal created and lead status updated
    await expect(page.locator('text=Deal created successfully')).toBeVisible();

    // Navigate to CRM to verify deal
    await page.click('text=CRM');
    await expect(page.locator('text=Converted Deal from Lead')).toBeVisible();

    // Navigate back to leads to verify lead status
    await page.click('text=Leads');
    await expect(page.locator('[data-testid="lead-card-Test Lead"]')).toContainText('Converted');
  });

  test('should delete a deal', async ({ page }) => {
    // Create a deal
    await page.click('text=CRM');
    await page.waitForURL('/crm');
    await createDeal(page, 'Delete Test Deal', 5000, 'prospecting', 10);
    await page.click('button:has-text("Close")');

    // Click on deal
    await page.click('[data-testid="deal-card-Delete Test Deal"]');

    // Delete deal
    await page.click('button:has-text("Delete Deal")');

    // Confirm deletion
    await page.click('button:has-text("Confirm")');

    // Verify deal is deleted
    await expect(page.locator('text=Delete Test Deal')).not.toBeVisible();
    await expect(page.locator('text=Deal deleted successfully')).toBeVisible();
  });

  test('should validate deal form inputs', async ({ page }) => {
    // Navigate to CRM page
    await page.click('text=CRM');
    await page.waitForURL('/crm');

    // Click "Create Deal" button
    await page.click('button:has-text("Create Deal")');

    // Try to submit with invalid data
    await page.click('button[type="submit"]');

    // Verify validation errors
    await expect(page.locator('text=Title is required')).toBeVisible();
    await expect(page.locator('text=Amount is required')).toBeVisible();
    await expect(page.locator('text=Stage is required')).toBeVisible();

    // Fill with invalid amount
    await page.fill('[name="title"]', 'Invalid Deal');
    await page.fill('[name="amount"]', '-1000');
    await page.click('button[type="submit"]');

    // Verify amount validation
    await expect(page.locator('text=Amount must be greater than 0')).toBeVisible();

    // Fill with invalid probability
    await page.fill('[name="amount"]', '10000');
    await page.fill('[name="probability"]', '150');
    await page.click('button[type="submit"]');

    // Verify probability validation
    await expect(page.locator('text=Probability must be between 0 and 100')).toBeVisible();
  });
});

async function createDeal(
  page: any,
  title: string,
  amount: number,
  stage: string,
  probability: number
): Promise<void> {
  await page.click('button:has-text("Create Deal")');
  await page.fill('[name="title"]', title);
  await page.fill('[name="amount"]', amount.toString());
  await page.selectOption('[name="stage"]', stage);
  await page.fill('[name="probability"]', probability.toString());
  await page.fill('[name="expected_close_date"]', '2024-12-31');
  await page.click('[data-testid="lead-select"]');
  await page.click('text=Test Lead');
  await page.click('button[type="submit"]');
  await expect(page.locator('text=Deal created successfully')).toBeVisible();
}
