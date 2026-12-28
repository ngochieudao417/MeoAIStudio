"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
	duAnDaCo,
	ghiNguon,
	taiVideo,
	timNguon,
	type Nguon,
} from "@/clipsyncai";
import { Button } from "@/components/ui/button";
import { EditorCore } from "@/core";
import { processMediaAssets } from "@/media/processing";
import { DEFAULT_NEW_ELEMENT_DURATION } from "@/timeline/creation";
import { buildElementFromMedia } from "@/timeline/element-utils";
import { mediaTimeFromSeconds } from "@/wasm";

/** Điểm vào từ ClipSyncAI: /opencut/nhap?job=<số> hoặc ?p=<đường dẫn video trong Thư viện>. */
export default function NhapPage() {
	return (
		<Suspense>
			<Nhap />
		</Suspense>
	);
}

async function taoDuAn({
	nguon,
	onProgress,
}: {
	nguon: Nguon;
	onProgress: (pct: number) => void;
}): Promise<string> {
	const editor = EditorCore.getInstance();
	const file = await taiVideo({ p: nguon.p, onProgress });
	const projectId = await editor.project.createNewProject({ name: nguon.ten });
	try {
		const [asset] = await processMediaAssets({ files: [file] });
		const media =
			asset && (await editor.media.addMediaAsset({ projectId, asset }));
		if (!media) {
			throw new Error(
				"Không đưa được video vào trình dựng. Có thể trình duyệt đã hết chỗ lưu: xóa bớt dự án cũ rồi thử lại.",
			);
		}
		editor.timeline.insertElement({
			element: buildElementFromMedia({
				mediaId: media.id,
				mediaType: media.type,
				name: media.name,
				duration: media.duration
					? mediaTimeFromSeconds({ seconds: media.duration })
					: DEFAULT_NEW_ELEMENT_DURATION,
				startTime: mediaTimeFromSeconds({ seconds: 0 }),
			}),
			placement: { mode: "auto", trackType: "video" },
		});
		editor.command.clear(); // Ctrl+Z không được gỡ luôn video vừa nhập
		await editor.project.saveCurrentProject();
		ghiNguon({ projectId, nguon });
		return projectId;
	} catch (e) {
		await editor.project.deleteProjects({ ids: [projectId] });
		throw e;
	}
}

function Nhap() {
	const q = useSearchParams();
	const router = useRouter();
	const [pct, setPct] = useState(0);
	const [loi, setLoi] = useState("");
	const daChay = useRef(false);

	useEffect(() => {
		if (daChay.current) return; // StrictMode chạy effect hai lần, tránh tạo hai dự án
		daChay.current = true;
		(async () => {
			const nguon = await timNguon({ job: q.get("job"), p: q.get("p") });
			const editor = EditorCore.getInstance();
			await editor.project.loadAllProjects();
			const id =
				duAnDaCo({
					nguon,
					projectIds: editor.project.getSavedProjects().map((d) => d.id),
				}) ?? (await taoDuAn({ nguon, onProgress: setPct }));
			router.replace(`/editor?id=${id}`);
		})().catch((e) => {
			console.error("Nhập video lỗi:", e);
			setLoi(e instanceof Error ? e.message : "Không mở được video này.");
		});
	}, [q, router]);

	return (
		<div className="bg-background flex h-screen w-screen flex-col items-center justify-center gap-4 px-6 text-center">
			{loi ? (
				<>
					<p className="text-destructive max-w-md text-sm" role="alert">
						{loi}
					</p>
					<Button variant="outline" onClick={() => router.push("/projects")}>
						Xem các dự án
					</Button>
				</>
			) : (
				<>
					<Loader2 className="text-muted-foreground size-8 animate-spin" />
					<p className="text-muted-foreground text-sm" role="status">
						Đang đưa video vào trình dựng… {pct > 0 && `${pct}%`}
					</p>
				</>
			)}
		</div>
	);
}
