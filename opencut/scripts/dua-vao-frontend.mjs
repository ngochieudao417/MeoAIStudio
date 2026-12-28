// Đưa bản build tĩnh vào frontend/public/opencut để giao diện chính phục vụ cùng cổng.
// Cùng cổng thì trình dựng gọi được /backend mà không vướng CORS, và không phải chạy thêm server.
import { cpSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";

const goc = join(import.meta.dirname, "..");
const ra = join(goc, "out");
const dich = join(goc, "..", "frontend", "public", "opencut");

if (!existsSync(join(ra, "editor.html"))) throw new Error("Chưa có bản build trong opencut/out.");
rmSync(dich, { recursive: true, force: true });
cpSync(ra, dich, { recursive: true });
console.log(`Đã đưa trình dựng phim vào ${dich}`);
