import assert from "node:assert/strict";
import test from "node:test";
import { buildLoadedTranscripts, parseTranscript } from "./lectures";

test("parseTranscript extracts Title header and timestamped segments for standard discourse transcripts", () => {
  const sample = [
    "Title (Vietnamese): Số 001. Lời huấn thị Ovada Katha. Ngày 21 tháng 9 năm 2024.",
    "",
    "[00:00] Speaker 1 Hôm nay, chúng ta cùng lắng nghe Pháp thoại.",
    "[03:15] Speaker 1 Khi các đối tượng bất ngờ xuất hiện.",
  ].join("\n");

  const parsed = parseTranscript(sample);
  assert.equal(
    parsed.headerTitle,
    "Số 001. Lời huấn thị Ovada Katha. Ngày 21 tháng 9 năm 2024."
  );
  assert.equal(parsed.segments.length, 2);
  assert.equal(parsed.segments[0]?.timestamp, "00:00");
  assert.equal(
    parsed.segments[0]?.text,
    "Hôm nay, chúng ta cùng lắng nghe Pháp thoại."
  );
});

test("parseTranscript skips leading markdown filename comments and parses trilingual practice guide headers cleanly", () => {
  const vietRaw = [
    "# 001_Aloke_Pay_Tayar_4.3.2025_viet.txt",
    "Title (Vietnamese): Số 001. Pháp thoại Hướng dẫn Thực hành Thiền (Aloke Pay Tayar). Ngày 4 tháng 3 năm 2025.",
    "",
    "[00:00] Speaker 1: Namo Tassa Bhagavato Arahato Sammasambuddhassa.",
    "[00:45] Speaker 1: Sammasambuddhassa — Đấng Chánh Đẳng Giác.",
  ].join("\n");

  const engRaw = [
    "# 001_Aloke_Pay_Tayar_4.3.2025_eng.txt",
    "Title (English): Number 001. Aloke Pay Tayar (Practical Meditation Instructions). March 4, 2025.",
    "",
    "[00:00] Speaker 1: Namo Tassa Bhagavato Arahato Sammasambuddhassa.",
    "[00:45] Speaker 1: Sammasambuddhassa—who has fully comprehended the Four Noble Truths.",
  ].join("\n");

  const burmRaw = [
    "# 001_Aloke_Pay_Tayar_4.3.2025_burm.txt",
    "(001) အလုပ်ပေးတရား (4.3.2025)",
    "",
    "[00:00] Speaker 1: နမောတဿဘဂဝတောအရဟတောသမ္မာသမ္ဗုဒ္ဓဿ။",
    "[00:45] Speaker 1: ။သမ္မာသမ္ဗုဒ္ဓဿ။",
  ].join("\n");

  const loaded = buildLoadedTranscripts({
    viet: vietRaw,
    eng: engRaw,
    burm: burmRaw,
  });

  assert.equal(
    loaded.titles.viet,
    "Số 001. Pháp thoại Hướng dẫn Thực hành Thiền (Aloke Pay Tayar). Ngày 4 tháng 3 năm 2025."
  );
  assert.equal(
    loaded.titles.eng,
    "Number 001. Aloke Pay Tayar (Practical Meditation Instructions). March 4, 2025."
  );
  assert.equal(loaded.titles.burm, "(001) အလုပ်ပေးတရား (4.3.2025)");

  assert.equal(
    loaded.previews.viet,
    "Namo Tassa Bhagavato Arahato Sammasambuddhassa."
  );
  assert.equal(loaded.rows.length, 2);
  assert.equal(loaded.rows[0]?.timestamp, "00:00");
  assert.equal(
    loaded.rows[0]?.viet?.text,
    "Namo Tassa Bhagavato Arahato Sammasambuddhassa."
  );
});

test("preserves P001 in a Burmese-only untimed transcript and never fabricates timestamps", () => {
  const burm = "[P001] [Speaker 1] နမော တဿ\n[P002] [Speaker 2] သာဓု";
  const p = parseTranscript(burm);
  assert.equal(p.headerTitle, null);
  assert.equal(p.segments.length, 2);
  assert.equal(p.segments[0].text, "[P001] နမော တဿ");
  assert.equal(p.segments[1].speaker, "Speaker 2");
  assert(p.segments.every(s=>s.timestamp===null&&s.seconds===null));
  const loaded=buildLoadedTranscripts({burm});
  assert.equal(loaded.rows.length,2);
  assert(loaded.rows.every(r=>r.burm&&!r.eng&&!r.viet));
});
