/**
 * Nối trình dựng với ClipSyncAI: lấy video của job hoặc của Thư viện, và gửi bản dựng về.
 * Trang này chạy cùng cổng với giao diện chính nên gọi thẳng /backend/* (rewrites của frontend).
 */
const BACKEND = "/backend";
const KHOA_LUU = "clipsyncai_opencut";

/** Dự án được mở từ đâu, để lưu bản dựng về đúng chỗ và không nhập lại video lần hai. */
export interface Nguon {
	/** Số job; null nếu mở từ Thư viện. */
	job: number | null;
	/** Đường dẫn video lúc nhập vào trình dựng. */
	p: string;
	ten: string;
}

/** Trình dựng nằm trong iframe của giao diện chính nên phải chuyển trang ở cửa sổ ngoài. */
export function moClipSync({ duong }: { duong: string }): void {
	(window.top ?? window).location.href = duong;
}

type SoGhep = Record<string, Nguon>;

function docSo(): SoGhep {
	try {
		return JSON.parse(localStorage.getItem(KHOA_LUU) ?? "{}") as SoGhep;
	} catch {
		return {};
	}
}

export function nguonCua({ projectId }: { projectId: string }): Nguon | null {
	return docSo()[projectId] ?? null;
}

export function ghiNguon({
	projectId,
	nguon,
}: {
	projectId: string;
	nguon: Nguon;
}): void {
	localStorage.setItem(
		KHOA_LUU,
		JSON.stringify({ ...docSo(), [projectId]: nguon }),
	);
}

/** Dự án đã tạo trước đó cho cùng job, hoặc cùng file nếu mở từ Thư viện. */
export function duAnDaCo({
	nguon,
	projectIds,
}: {
	nguon: Nguon;
	projectIds: string[];
}): string | null {
	const so = docSo();
	return (
		projectIds.find((id) => {
			const cu = so[id];
			if (!cu) return false;
			return nguon.job === null
				? cu.job === null && cu.p === nguon.p
				: cu.job === nguon.job;
		}) ?? null
	);
}

async function docJson<T>(r: Response): Promise<T> {
	const d = (await r.json().catch(() => null)) as
		| (T & { ok?: boolean; msg?: string })
		| null;
	if (!d) {
		throw new Error(
			r.status === 404
				? "Server đang chạy bản cũ. Hãy tắt và mở lại ứng dụng."
				: "Không kết nối được server. Hãy chạy CHAY-APP.bat rồi thử lại.",
		);
	}
	if (!d.ok) throw new Error(d.msg || "Có lỗi xảy ra.");
	return d;
}

const tenFile = (p: string) => p.split(/[\\/]/).pop() || "video.mp4";

export async function timNguon({
	job,
	p,
}: {
	job: string | null;
	p: string | null;
}): Promise<Nguon> {
	if (!job) {
		if (!p) throw new Error("Chưa chọn video nào để dựng.");
		return { job: null, p, ten: tenFile(p).replace(/\.[^.]+$/, "") };
	}
	const { jobs } = await docJson<{
		jobs: { id: number; ten: string; tieu_de: string; out: string }[];
	}>(
		await fetch(`${BACKEND}/api/luong/ds`, {
			cache: "no-store",
			headers: { "X-ClipSync": "1" },
		}),
	);
	const j = jobs.find((x) => x.id === Number(job));
	if (!j) throw new Error("Không tìm thấy job này.");
	if (!j.out) throw new Error("Job này chưa xuất xong video nên chưa dựng được.");
	return { job: j.id, p: j.out, ten: j.tieu_de || j.ten };
}

export async function taiVideo({
	p,
	onProgress,
}: {
	p: string;
	onProgress: (pct: number) => void;
}): Promise<File> {
	const r = await fetch(`${BACKEND}/video?p=${encodeURIComponent(p)}`);
	if (!r.ok || !r.body) {
		throw new Error("Không đọc được video. File có thể đã bị xóa hoặc đổi chỗ.");
	}
	const tong = Number(r.headers.get("Content-Length")) || 0;
	const kieu = r.headers.get("Content-Type") ?? "";
	const phan: BlobPart[] = [];
	let da = 0;
	const doc = r.body.getReader();
	for (;;) {
		const { done, value } = await doc.read();
		if (done) break;
		phan.push(value);
		da += value.length;
		if (tong) onProgress(Math.round((da / tong) * 100));
	}
	return new File(phan, tenFile(p), {
		type: kieu.startsWith("video/") ? kieu : "video/mp4",
	});
}

/** Next.js chỉ chuyển tiếp 10 MB đầu của mỗi request nên phải gửi từng khúc. */
const CO_KHUC = 8 * 1024 * 1024;

/** Gửi bản dựng MP4 về ClipSyncAI. Trả số job nhận video. */
export async function luuVe({
	buffer,
	ten,
	nguon,
}: {
	buffer: ArrayBuffer;
	ten: string;
	nguon: Nguon | null;
}): Promise<number> {
	const q = new URLSearchParams({
		ma: crypto.randomUUID(),
		tong: String(buffer.byteLength),
		ten,
	});
	if (nguon?.job) q.set("id", String(nguon.job));
	if (nguon) q.set("nguon", nguon.p);
	for (let tu = 0; tu < buffer.byteLength; tu += CO_KHUC) {
		q.set("tu", String(tu));
		const { id } = await docJson<{ id: number | null }>(
			await fetch(`${BACKEND}/api/luong/ban_dung?${q}`, {
				method: "POST",
				headers: {
					"X-ClipSync": "1",
					"Content-Type": "application/octet-stream",
				},
				body: new Uint8Array(
					buffer,
					tu,
					Math.min(CO_KHUC, buffer.byteLength - tu),
				),
			}),
		);
		if (id) return id;
	}
	throw new Error("Bản dựng trống, chưa lưu được.");
}
