import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { resolveAnimeOptions } from "../../src/config/animeConfig.ts";
import { animeData } from "../../src/data/anime.ts";
import {
	normalizeAnimeItem,
	parseAnimeSnapshot,
	sanitizeExternalLink,
	sanitizeMediaUrl,
	sortAnimeList,
} from "../../src/utils/anime/normalize.ts";
import { getAnimeList } from "../../src/utils/anime-data.ts";

test.describe("Anime 数据源与配置解析契约", () => {
	test("本地收藏包含用户番剧清单并使用统一本地封面", async () => {
		const expected = [
			["间谍过家家 第一季", "completed", 25, 25],
			["间谍过家家 第二季", "watching", 4, 12],
			["茉莉花酱的好感度正在崩坏", "watching", 7, 8],
			["Re：从零开始的异世界生活 第一季", "completed", 25, 25],
			["Re：从零开始的异世界生活 第二季", "completed", 25, 25],
			["Re：从零开始的异世界生活 第三季", "completed", 16, 16],
			["Re：从零开始的异世界生活 第四季", "completed", 14, 14],
			["约会大作战", "watching", 9, 13],
			["关于邻家的天使大人不知不觉把我惯成了废人 第一季", "completed", 12, 12],
			["总之就是非常可爱", "completed", 12, 12],
			["前辈是男孩子", "planned", 0, 12],
			["莉可丽丝", "completed", 13, 13],
			["紫罗兰永恒花园", "completed", 13, 13],
			["更衣人偶坠入爱河", "completed", 12, 12],
			["Fate 系列", "planned", 0, 26],
			["关于邻家的天使大人不知不觉把我惯成了废人 第二季", "completed", 12, 12],
			["CLANNAD 第一季", "completed", 23, 23],
			["CLANNAD 第二季 ～AFTER STORY～", "completed", 24, 24],
			["更衣人偶坠入爱河 第二季", "completed", 12, 12],
			["总之就是非常可爱 第二季", "completed", 12, 12],
			["无职转生～到了异世界就拿出真本事～ 第一季", "completed", 23, 23],
			["无职转生～到了异世界就拿出真本事～ 第二季", "completed", 25, 25],
			["无职转生～到了异世界就拿出真本事～ 第三季 上半部", "completed", 14, 14],
			["和班上第二可爱的女孩子成为了朋友", "planned", 0, 12],
			["薰香花朵凛然绽放", "planned", 0, 13],
			["圣剑学院的魔剑使", "planned", 0, 12],
			["86 -不存在的战区-", "watching", 8, 11],
			["魔王的女儿太温柔了！！", "planned", 0, 12],
			["重启人生的千金小姐正在攻略龙帝陛下", "completed", 12, 12],
			["魔女之旅", "planned", 0, 12],
			["狼与香辛料", "planned", 0, 13],
			["为美好的世界献上祝福！ 第一季", "completed", 10, 10],
			["为美好的世界献上祝福！ 第二季", "planned", 0, 10],
			["为美好的世界献上祝福！ 第三季", "planned", 0, 11],
			["天才王子的赤字国家振兴术", "completed", 12, 12],
			["身为魔王的我娶了奴隶精灵为妻，该如何表白我的爱？", "watching", 7, 12],
			["田中君总是如此慵懒", "completed", 12, 12],
			["女友成双 第一季", "completed", 12, 12],
			["女友成双 第二季", "completed", 12, 12],
			["缘之空", "completed", 12, 12],
			["你好，我是受心上人所托来做恋爱药的魔女。", "planned", 0, 12],
			["义妹生活", "planned", 0, 12],
		] as const;

		expect(animeData).toHaveLength(expected.length);
		expect(new Set(animeData.map((anime) => anime.title)).size).toBe(
			expected.length,
		);
		for (const [title, status, watched, total] of expected) {
			const item = animeData.find((anime) => anime.title === title);
			expect(item, `${title} should exist`).toBeDefined();
			expect(item?.status).toBe(status);
			expect(item?.progress).toEqual({ watched, total });
			expect(item?.cover).toMatch(/^\/assets\/anime\/covers\/.+\.webp$/);
			expect(item?.link).toMatch(/^https:\/\/bgm\.tv\/subject\/\d+$/);

			const metadata = await sharp(
				resolve(process.cwd(), "public", item?.cover?.slice(1) ?? ""),
			).metadata();
			expect(metadata.format).toBe("webp");
			expect(metadata.width, title).toBeGreaterThanOrEqual(400);
			expect(metadata.height, title).toBeGreaterThanOrEqual(600);
			expect(metadata.height, title).toBeGreaterThan(metadata.width ?? 0);
		}
	});

	test("resolveAnimeOptions: 默认本地模式与配置安全解析", () => {
		const defaultResolved = resolveAnimeOptions({
			enable: true,
			source: { kind: "local" },
			fallback: { kind: "local" },
			providers: {
				bangumi: { enable: false, userId: "" },
				bilibili: { enable: false, vmid: "" },
			},
			snapshot: {
				directory: "src/data/anime-snapshots",
				staleAfterDays: 30,
				keepLastValid: true,
			},
		});

		expect(defaultResolved.enable).toBe(true);
		expect(defaultResolved.source.kind).toBe("local");
		expect(defaultResolved.fallback).toBe("local");
		expect(defaultResolved.snapshot.directory).toBe("src/data/anime-snapshots");
		expect(defaultResolved.snapshot.staleAfterDays).toBe(30);

		// 快照模式路径遍历防御
		const traversalResolved = resolveAnimeOptions({
			enable: true,
			source: {
				kind: "snapshot",
				provider: "bangumi",
				file: "../../passwords.json",
			},
			fallback: { kind: "empty" },
			providers: {
				bangumi: { enable: true, userId: "test" },
				bilibili: { enable: false, vmid: "" },
			},
			snapshot: {
				directory: "src/data/anime-snapshots/../",
				staleAfterDays: 0,
				keepLastValid: true,
			},
		});

		expect(traversalResolved.source.kind).toBe("snapshot");
		expect(traversalResolved.source.file).toBe("bangumi.json"); // 非法路径被纠正
		expect(traversalResolved.snapshot.directory).toBe(
			"src/data/anime-snapshots",
		);
		expect(traversalResolved.snapshot.staleAfterDays).toBe(30);
		expect(traversalResolved.fallback).toBe("empty");
	});

	test("normalizeAnimeItem: 字段清洗、范围约束与边界校验", () => {
		// 1. 无标题丢弃
		expect(normalizeAnimeItem({ title: "", status: "watching" })).toBeNull();
		expect(normalizeAnimeItem({ status: "watching" })).toBeNull();

		// 2. 合法字段标准化
		const item = normalizeAnimeItem({
			title: "  Frieren: Beyond Journey's End  ",
			status: "onHold",
			rating: 9.88,
			progress: { watched: 15, total: 28 },
			year: "2023-09-29",
			cover: "https://example.com/cover.webp",
			link: "https://bgm.tv/subject/400000",
			description: "<b>Epic journey</b> with magic.\n\nEnjoy!",
			genres: ["Adventure", "Fantasy", "#Adventure"],
			studio: "Madhouse",
			identity: {
				provider: "bangumi",
				subjectId: "400000",
			},
		});

		expect(item).not.toBeNull();
		expect(item?.title).toBe("Frieren: Beyond Journey's End");
		expect(item?.status).toBe("onHold");
		expect(item?.rating).toBe(9.9);
		expect(item?.progress).toEqual({ watched: 15, total: 28 });
		expect(item?.year).toBe("2023");
		expect(item?.cover).toBe("https://example.com/cover.webp");
		expect(item?.link).toBe("https://bgm.tv/subject/400000");
		expect(item?.description).toBe("Epic journey with magic. Enjoy!");
		expect(item?.genres).toEqual(["Adventure", "Fantasy"]);
		expect(item?.studio).toBe("Madhouse");
		expect(item?.identity?.provider).toBe("bangumi");

		// 3. 安全 URL 清洗
		expect(sanitizeMediaUrl("javascript:alert(1)")).toBeUndefined();
		expect(sanitizeMediaUrl("data:image/png;base64,123")).toBeUndefined();
		expect(sanitizeMediaUrl("//cdn.example.com/img.jpg")).toBe(
			"https://cdn.example.com/img.jpg",
		);
		expect(sanitizeMediaUrl("/assets/anime/local.webp")).toBe(
			"/assets/anime/local.webp",
		);
		expect(sanitizeExternalLink("javascript:void(0)")).toBeUndefined();
		expect(sanitizeExternalLink("http://example.com")).toBe(
			"https://example.com",
		);

		// 4. 进度溢出截断
		const overflow = normalizeAnimeItem({
			title: "Overflow",
			status: "watching",
			progress: { watched: 30, total: 12 },
		});
		expect(overflow?.progress).toEqual({ watched: 12, total: 12 });
	});

	test("sortAnimeList: 稳定排序（状态优先级 -> 年份倒序 -> 标题字典序）", () => {
		const items = [
			{
				title: "Alpha",
				status: "dropped" as const,
				rating: 6,
				progress: { watched: 1, total: 12 },
				year: "2020",
				genres: [],
			},
			{
				title: "Beta",
				status: "watching" as const,
				rating: 9,
				progress: { watched: 2, total: 12 },
				year: "2021",
				genres: [],
			},
			{
				title: "Gamma",
				status: "watching" as const,
				rating: 9,
				progress: { watched: 2, total: 12 },
				year: "2024",
				genres: [],
			},
			{
				title: "Delta",
				status: "completed" as const,
				rating: 10,
				progress: { watched: 12, total: 12 },
				year: "2023",
				genres: [],
			},
		];

		const sorted = sortAnimeList(items);
		expect(sorted[0].title).toBe("Delta");
		expect(sorted[1].title).toBe("Gamma");
		expect(sorted[2].title).toBe("Beta");
		expect(sorted[3].title).toBe("Alpha");
	});

	test("parseAnimeSnapshot: 解析 Envelope 结构与旧数据数组", () => {
		const envelopeData = {
			schemaVersion: 1,
			provider: "bangumi",
			fetchedAt: "2025-01-01T00:00:00.000Z",
			accountRef: "shirone",
			items: [
				{
					title: "Clannad",
					status: "completed",
					rating: 9.8,
					progress: { watched: 24, total: 24 },
					year: "2007",
					genres: ["Drama", "Romance"],
				},
			],
		};

		const resEnvelope = parseAnimeSnapshot(JSON.stringify(envelopeData));
		expect(resEnvelope).not.toBeNull();
		expect(resEnvelope?.items.length).toBe(1);
		expect(resEnvelope?.envelope?.provider).toBe("bangumi");
		expect(resEnvelope?.items[0].title).toBe("Clannad");

		const rawArrayData = [
			{
				title: "Steins;Gate",
				status: "completed",
				rating: 9.9,
				progress: { watched: 24, total: 24 },
				year: "2011",
				genres: ["Sci-Fi"],
			},
		];

		const resArray = parseAnimeSnapshot(JSON.stringify(rawArrayData));
		expect(resArray).not.toBeNull();
		expect(resArray?.items.length).toBe(1);
		expect(resArray?.items[0].title).toBe("Steins;Gate");
	});

	test("getAnimeList: 默认 local 数据与 fallback 机制", async () => {
		// 指定 local 模式
		const localList = await getAnimeList({
			enable: true,
			source: { kind: "local" },
			fallback: "local",
			snapshot: {
				directory: "src/data/anime-snapshots",
				staleAfterDays: 30,
				keepLastValid: true,
			},
		});
		expect(localList).toEqual(animeData);

		// 当前快照模式
		const list = await getAnimeList();
		expect(list.length).toBeGreaterThan(0);

		// 禁用状态
		const disabledList = await getAnimeList({
			enable: false,
			source: { kind: "local" },
			fallback: "empty",
			snapshot: {
				directory: "src/data/anime-snapshots",
				staleAfterDays: 30,
				keepLastValid: true,
			},
		});
		expect(disabledList.length).toBe(0);

		// 快照丢失回退 local
		const fallbackLocal = await getAnimeList({
			enable: true,
			source: { kind: "snapshot", file: "non_existent.json" },
			fallback: "local",
			snapshot: {
				directory: "src/data/anime-snapshots",
				staleAfterDays: 30,
				keepLastValid: true,
			},
		});
		expect(fallbackLocal.length).toBe(animeData.length);

		// 快照丢失回退 empty
		const fallbackEmpty = await getAnimeList({
			enable: true,
			source: { kind: "snapshot", file: "non_existent.json" },
			fallback: "empty",
			snapshot: {
				directory: "src/data/anime-snapshots",
				staleAfterDays: 30,
				keepLastValid: true,
			},
		});
		expect(fallbackEmpty.length).toBe(0);
	});
});
