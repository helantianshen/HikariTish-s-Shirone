import { expect, test } from "@playwright/test";

test.describe("导入的 Obsidian 文章", () => {
	test("公开技术文章和 AI 工作站文章均可直接访问", async ({ page }) => {
		await page.goto("/posts/docker/docker常用命令/", {
			waitUntil: "domcontentloaded",
		});
		await expect(page.locator('[data-pagefind-meta="title"]')).toContainText(
			"Docker常用命令",
		);
		await expect(page.locator(".markdown-content")).toContainText(
			"Docker 常用命令",
		);
		await expect(page.locator("#post-cover img")).toBeVisible();

		await page.goto("/posts/ai-workstation/goland-调优/", {
			waitUntil: "domcontentloaded",
		});
		await expect(page.locator('[data-pagefind-meta="title"]')).toContainText(
			"GoLand 调优",
		);
		await expect(page.locator(".markdown-content")).toContainText(
			"自定义虚拟机选项",
		);
		await expect(page.locator(".protected-post")).toHaveCount(0);

	});

	test("Go GMP 与 Context 文章在详情页和列表卡片展示本地封面", async ({
		page,
	}) => {
		await page.goto("/posts/go/go-gmp-调度算法/", {
			waitUntil: "domcontentloaded",
		});
		await expect(page.locator("#post-cover img")).toBeVisible();

		await page.goto("/posts/go/go-context-底层原理/", {
			waitUntil: "domcontentloaded",
		});
		await expect(page.locator("#post-cover img")).toBeVisible();

		const contextCard = page
			.locator(".m3-blog-postcard")
			.filter({ hasText: "Go Context 底层原理" });
		let contextCardFound = false;
		for (let pageNumber = 1; pageNumber <= 20; pageNumber++) {
			const response = await page.goto(
				pageNumber === 1 ? "/" : `/${pageNumber}/`,
				{ waitUntil: "domcontentloaded" },
			);
			if (!response?.ok()) break;
			if ((await contextCard.count()) > 0) {
				await expect(
					contextCard.locator(".m3-blog-postcard__cover img"),
				).toBeVisible();
				contextCardFound = true;
				break;
			}
		}
		expect(contextCardFound).toBe(true);
	});

	test("新增 Async/Await 文章可直接访问", async ({ page }) => {
		await page.goto(
			"/posts/go/从-channel-到-future-用-go-实现-async-await-模型/",
			{ waitUntil: "domcontentloaded" },
		);
		await expect(page.locator('[data-pagefind-meta="title"]')).toContainText(
			"从 Channel 到 Future：用 Go 实现 Async/Await 模型",
		);
		await expect(page.locator(".markdown-content")).toContainText(
			"Go 本身没有",
		);
	});

	test("文章详情与标签索引使用整理后的标签体系", async ({ page }) => {
		await page.goto("/posts/go/go-gmp-调度算法/", {
			waitUntil: "domcontentloaded",
		});
		await expect(page.locator(".m3-blog-postmeta__tags")).toHaveText(
			"go/并发/底层原理",
		);

		await page.goto("/tags/", { waitUntil: "domcontentloaded" });
		const chips = page.locator(".tag-index__chip");
		await expect(chips).toHaveCount(37);
		for (const [tag, count] of [
			["go", "14"],
			["gin", "12"],
			["docker", "2"],
			["分布式", "2"],
			["主从模式", "1"],
		] as const) {
			const chip = page.locator(
				`.tag-index__chip[aria-label="View all posts with the ${tag} tag"]`,
			);
			await expect(chip).toHaveCount(1);
			await expect(chip.locator(".tag-index__count")).toHaveText(count);
		}
	});
});
