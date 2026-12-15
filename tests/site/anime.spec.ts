import { expect, test } from "@playwright/test";

/**
 * 番剧页功能锁定（pages/anime.astro -> organisms/AnimeSection.svelte）。
 * 交互语言与友链/动态页同构：PageHeader 页内大标题（装饰图标）、
 * 官方 Chips 状态筛选原子（单选、再点取消）、筛选状态 URL 同步（?status=）、
 * LoadingIndicator 三段过渡、加载更多按钮。
 * 番剧页有独立的网格与列表偏好，全部列表按观看状态分组。
 * 断言基于本地收藏数据集，封面全部本地化；站点语言为 zh_CN。
 */

const INITIAL_VISIBLE_COUNT = 12;

test.describe("番剧页", () => {
	test.beforeEach(async ({ page }) => {
		// 卡片级断言跑在确定布局下：预置 grid 偏好（默认 list 见专项用例）
		await page.addInitScript(() =>
			localStorage.setItem("post-list-mode", "grid"),
		);
		await page.goto("/anime/");
		await expect(page.locator(".anime-card")).toHaveCount(
			INITIAL_VISIBLE_COUNT,
		);
	});

	test("渲染番剧卡片（状态 pill / 评分 / 真实封面 / 进度条）", async ({
		page,
	}) => {
		const watching = page.locator(".anime-card").first();
		await expect(watching).toHaveAttribute("data-status", "watching");
		await expect(watching.locator(".anime-card__title")).toHaveText(
			"间谍过家家 第二季",
		);
		await expect(watching.locator(".m3-progress--linear")).toHaveCount(1);
		await expect(watching.locator(".anime-card__progress-text")).toHaveText(
			"4/12",
		);

		await page.getByRole("button", { name: "看完", exact: true }).click();
		const first = page.locator('.anime-card[data-status="completed"]').first();
		await expect(first).toHaveAttribute("data-status", "completed");
		await expect(first.locator(".anime-card__title")).toHaveText(
			"为美好的世界献上祝福！ 第一季",
		);
		// 状态 tonal pill（i18n 文案 + 语义色注入）
		await expect(first.locator(".anime-card__status")).toHaveText("看完");
		await expect(first.locator(".anime-card__status")).toHaveCSS(
			"color",
			/rgb\(|var\(--tertiary\)/,
		);
		// 评分 scrim pill（封面右上，star + 数字）
		await expect(first.locator(".anime-card__rating")).toContainText("7.7");
		// 迁移数据带真实封面与外链：封面 img + 可点 <a> + 悬停播放层
		await expect(first.locator(".anime-card__cover-img")).toHaveCount(1);
		await expect(first.locator("a.anime-card__cover")).toHaveCount(1);
		await expect(first.locator("a.anime-card__cover")).toHaveAttribute(
			"href",
			/https:\/\/bgm\.tv\/subject\/135275/,
		);
		await expect(first.locator(".anime-card__play")).toHaveCount(1);
		// completed 卡不渲染进度条；watching 卡渲染 determinate 进度 + watched/total
		await expect(first.locator(".m3-progress--linear")).toHaveCount(0);
		// 元信息行与题材弱标签
		await expect(first.locator(".anime-card__meta")).toHaveText(
			"2016 · Studio Deen",
		);
		await expect(first.locator(".anime-card__genre").first()).toHaveText(
			"#异世界",
		);
		// 带评分的条目仍渲染评分 scrim pill
		const lycoris = page
			.locator('.anime-card[data-status="completed"]')
			.filter({ hasText: "莉可丽丝" });
		await expect(lycoris.locator(".anime-card__rating")).toContainText("6.3");
	});

	test("显示页头、状态筛选，并按在看、想看、看完的顺序排列", async ({
		page,
	}) => {
		await expect(page.locator(".page-header")).toHaveCount(1);
		await expect(page.locator(".page-header__title")).toHaveText("番剧");
		await expect(page.locator(".page-header__icon svg")).toHaveCount(1);
		// 官方 Chips 原子（filter 形态 + 状态前置图标），只列数据中出现的状态
		const chips = page.locator(".anime-section__chips .m3-chip--filter");
		await expect(chips).toHaveCount(3);
		await expect(page.locator(".anime-section__count")).toHaveText("42 部番剧");

		const loadMore = page.getByRole("button", { name: "加载更多" });
		await loadMore.click();
		await loadMore.click();
		await loadMore.click();
		const cards = page.locator(".anime-card");
		await expect(cards).toHaveCount(42);
		const statuses = await cards.evaluateAll((elements) =>
			elements.map((card) => card.getAttribute("data-status")),
		);
		expect(statuses).toEqual([
			...Array(5).fill("watching"),
			...Array(12).fill("planned"),
			...Array(25).fill("completed"),
		]);
	});

	test("单选状态筛选（再点取消恢复全部，aria-pressed 同步 + URL ?status=）", async ({
		page,
	}) => {
		const watchingChip = page.getByRole("button", {
			name: "在看",
			exact: true,
		});
		await watchingChip.click();
		await expect(watchingChip).toHaveAttribute("aria-pressed", "true");
		await expect(page).toHaveURL(/[?&]status=watching/);
		await expect(page.locator(".anime-card")).toHaveCount(5);
		await expect(page.locator(".anime-section__count")).toHaveText("5 部番剧");
		await watchingChip.click();
		await expect(watchingChip).toHaveAttribute("aria-pressed", "false");
		await expect(page.locator(".anime-card")).toHaveCount(
			INITIAL_VISIBLE_COUNT,
		);
		// 取消筛选后 URL 参数移除
		await expect(page).not.toHaveURL(/status=/);
	});

	test("深链恢复筛选（?status=completed）与空态", async ({ page }) => {
		await page.goto("/anime/?status=completed");
		const completedChip = page.getByRole("button", {
			name: "看完",
			exact: true,
		});
		await expect(completedChip).toHaveAttribute("aria-pressed", "true");
		await expect(page.locator(".anime-card")).toHaveCount(
			INITIAL_VISIBLE_COUNT,
		);
		await expect(page.locator(".anime-section__count")).toHaveText("25 部番剧");
		await expect(page.locator(".anime-card__title").first()).toHaveText(
			"为美好的世界献上祝福！ 第一季",
		);
		// 未知状态值 → 空态文案
		await page.goto("/anime/?status=nonsense");
		await expect(page.locator(".anime-section__empty")).toBeVisible();
		await expect(page.locator(".anime-section__empty")).toContainText(
			"没有符合条件的番剧",
		);
	});

	test("状态筛选切换播放 LoadingIndicator 过渡后揭幕", async ({ page }) => {
		await page.getByRole("button", { name: "想看", exact: true }).click();
		// 三段过渡的指示器阶段（contained LoadingIndicator 出现在内容区）
		await expect(
			page.locator(".anime-section__loading .m3-loading--contained"),
		).toBeVisible();
		// 过渡收敛后展示 planned 收藏
		await expect(page.locator(".anime-card")).toHaveCount(12);
		await expect(page.locator(".anime-card__title")).toHaveText([
			"前辈是男孩子",
			"Fate 系列",
			"魔王的女儿太温柔了！！",
			"魔女之旅",
			"和班上第二可爱的女孩子成为了朋友",
			"薰香花朵凛然绽放",
			"圣剑学院的魔剑使",
			"狼与香辛料",
			"为美好的世界献上祝福！ 第二季",
			"为美好的世界献上祝福！ 第三季",
			"你好，我是受心上人所托来做恋爱药的魔女。",
			"义妹生活",
		]);
		await expect(page.locator(".anime-section__loading")).toHaveCount(0);
	});

	test("grid 布局：海报网格按容器宽度分档列数", async ({ page }) => {
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--grid/);
		// 主栏受侧栏挤压（1280 视口下内容宽 ≈ 500-600px → 3 列档），列数 ≥ 2
		const columns = await page
			.locator(".anime-list")
			.evaluate(
				(el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
			);
		expect(columns).toBeGreaterThanOrEqual(2);
	});

	test("实时搜索过滤与清除（URL ?q= 同步）", async ({ page }) => {
		const searchInput = page.locator(".anime-section__search input");
		await expect(searchInput).toBeVisible();
		await searchInput.fill("莉可丽丝");
		await expect(page.locator(".anime-card")).toHaveCount(1);
		await expect(page.locator(".anime-card__title")).toHaveText("莉可丽丝");
		await expect(page).toHaveURL(
			/[?&]q=(%E8%8E%89%E5%8F%AF%E4%B8%BD%E4%B8%9D|莉可丽丝)/,
		);

		// 清除搜索恢复全部
		const clearBtn = page.locator(".anime-section__search-clear");
		await clearBtn.click();
		await expect(page.locator(".anime-card")).toHaveCount(
			INITIAL_VISIBLE_COUNT,
		);
		await expect(page).not.toHaveURL(/q=/);
	});

	test("筛选 URL 更新保留 Swup history state", async ({ page }) => {
		await page.goto("/anime/", { waitUntil: "networkidle" });
		await page.evaluate(() => {
			history.replaceState({ ...history.state, regressionMarker: "kept" }, "");
		});
		await page.locator(".anime-section__chips button").first().click();
		await expect
			.poll(() => page.evaluate(() => history.state?.regressionMarker))
			.toBe("kept");
	});

	test("工具栏快捷切换布局（List / Grid 互切与独立状态持久化）", async ({
		page,
	}) => {
		const listBtn = page.locator(
			'.anime-section__layout-btn[aria-label="列表"]',
		);
		const gridBtn = page.locator(
			'.anime-section__layout-btn[aria-label="网格"]',
		);

		// 默认 grid 海报网格
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--grid/);
		await expect(gridBtn).toHaveAttribute("aria-pressed", "true");

		// 切换到 list 横向卡片
		await listBtn.click();
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--list/);
		await expect(listBtn).toHaveAttribute("aria-pressed", "true");
		expect(
			await page.evaluate(() =>
				localStorage.getItem("shirone:anime-layout-mode"),
			),
		).toBe("list");

		// 切换回 grid 海报网格
		await gridBtn.click();
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--grid/);
		await expect(gridBtn).toHaveAttribute("aria-pressed", "true");
		expect(
			await page.evaluate(() =>
				localStorage.getItem("shirone:anime-layout-mode"),
			),
		).toBe("grid");
	});
});

/* 番剧页专属布局形态测试：默认 grid 海报网格 / 切换 list 横向卡片 */
test.describe("番剧页布局形态（独立偏好）", () => {
	test("list 布局：横向卡片（封面固定宽 + 正文铺开）", async ({ page }) => {
		await page.addInitScript(() =>
			localStorage.setItem("shirone:anime-layout-mode", "list"),
		);
		await page.goto("/anime/");
		await expect(page.locator(".anime-card")).toHaveCount(
			INITIAL_VISIBLE_COUNT,
		);
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--list/);
		const first = page.locator(".anime-card").first();
		await expect(first).toHaveCSS("flex-direction", "row");
		// 1280 视口 ≥ 768px 断点 → 11rem 封面（8.5rem 为小屏档）
		await expect(first.locator(".anime-card__cover")).toHaveCSS(
			"width",
			"176px",
		);
		// 正文铺开：标题/描述/进度在同一横排右侧
		await expect(first.locator(".anime-card__body")).toHaveCSS(
			"justify-content",
			"space-between",
		);
	});

	test("默认布局为 grid 海报网格", async ({ page }) => {
		await page.goto("/anime/");
		await expect(page.locator(".anime-card")).toHaveCount(
			INITIAL_VISIBLE_COUNT,
		);
		await expect(page.locator(".anime-list")).toHaveClass(/anime-list--grid/);
	});
});
