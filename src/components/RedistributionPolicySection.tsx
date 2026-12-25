import { ArrowLeft, Check, Copy } from "lucide-react";
import { useState } from "react";
import type { SiteLocale } from "../data/i18n";

interface PolicyRule {
  num: string;
  title: string;
  body: string;
}

interface PolicyCopy {
  navLabel: string;
  backLabel: string;
  kicker: string;
  title: string;
  lead: string;
  allowTitle: string;
  allowBody: string;
  rulesHeading: string;
  rules: PolicyRule[];
  citationLabel: string;
  citationTemplate: string;
  copyLabel: string;
  copiedLabel: string;
  contactPrefix: string;
  contactLink: string;
  readerWhisperPrefix: string;
  seoDescription: string;
}

export const REDISTRIBUTION_POLICY_COPY: Record<SiteLocale, PolicyCopy> = {
  vi: {
    navLabel: "Quy định chia sẻ",
    backLabel: "Thư viện Pháp thoại",
    kicker: "Pháp thí · Dhamma-dāna",
    title: "Quy định chia sẻ Pháp bảo",
    lead: "Toàn bộ bài giảng, bản dịch và tệp âm thanh tại đây được chia sẻ hoàn toàn miễn phí trên tinh thần Pháp thí. Quy định ngắn gọn này nhằm bảo vệ tính nguyên vẹn lời dạy của Quý Ngài, không vì mục đích thương mại hay hạn chế việc lan tỏa Chánh pháp.",
    allowTitle: "Được phép ngay · Không cần xin phép",
    allowBody:
      "Quý vị có thể chia sẻ trực tiếp đường dẫn gốc từ theartofnoting.com lên mạng xã hội, nhóm tu học hoặc tin nhắn mà không cần xin phép trước.",
    rulesHeading: "Khi đăng tải lại nội dung (âm thanh hoặc văn bản)",
    rules: [
      {
        num: "01",
        title: "Giữ nguyên vẹn nội dung gốc",
        body: "Đăng tải đầy đủ nguyên bản; không tự ý cắt ghép, lược bỏ, chỉnh sửa lời giảng, tệp âm thanh hay thêm nhận định, diễn giải cá nhân vào phần nội dung gốc.",
      },
      {
        num: "02",
        title: "Ghi rõ ngày giảng & nguồn gốc",
        body: "Luôn ghi đầy đủ tên Thiền sư, ngày giảng theo đúng thông tin của bản gốc và dẫn nguồn theartofnoting.com để người học tiện tra cứu đối chiếu.",
      },
      {
        num: "03",
        title: "Không tự ý chèn hình ảnh hoặc can thiệp AI",
        body: "Không tự ý chèn thêm hình ảnh minh họa, ảnh chân dung Quý Ngài, logo/bìa dễ gây hiểu nhầm kênh chính thức, và không dùng AI chỉnh sửa giọng nói, hình ảnh hay diễn giải lại bản dịch khi chưa được phép.",
      },
      {
        num: "04",
        title: "Hoàn toàn phi thương mại",
        body: "Không bật kiếm tiền, gắn quảng cáo, thu phí hay sử dụng Pháp bảo cho mục đích thương mại, gây quỹ hoặc quảng bá cá nhân/nhóm riêng.",
      },
    ],
    citationLabel: "Mẫu trích dẫn chuẩn (gợi ý khi đăng lại)",
    citationTemplate:
      "Nguồn: [Tên bài Pháp thoại] — [Tên Thiền sư] (Ngày giảng: DD/MM/YYYY) · theartofnoting.com",
    copyLabel: "Sao chép",
    copiedLabel: "Đã sao chép",
    contactPrefix:
      "Cần xin phép in ấn ấn tống, trích dẫn dài hoặc sử dụng kèm hình ảnh?",
    contactLink: "Gửi yêu cầu qua Biểu mẫu",
    readerWhisperPrefix:
      "Pháp thí miễn phí · Khi đăng lại, xin giữ nguyên nội dung và ghi rõ ngày giảng theo nguồn gốc ·",
    seoDescription:
      "Quy định chia sẻ Pháp bảo (Redistribution Policy) tại theartofnoting.com: khuyến khích chia sẻ link gốc miễn phí, yêu cầu giữ nguyên vẹn nội dung, ghi rõ ngày giảng theo nguồn gốc và không tự ý cắt ghép hay chèn hình ảnh khi chưa được phép.",
  },
  en: {
    navLabel: "Redistribution Policy",
    backLabel: "Dhamma Library",
    kicker: "Dhamma-dāna · Free Distribution",
    title: "Redistribution Policy",
    lead: "All discourses, translations, and audio recordings here are offered freely as a gift of Dhamma. These concise guidelines exist solely to preserve the accuracy and integrity of the teachings—never for commercial control.",
    allowTitle: "Always Permitted · No Permission Needed",
    allowBody:
      "You are warmly welcome to share direct links from theartofnoting.com across social media, study groups, and messages without prior permission.",
    rulesHeading: "When reposting text or audio elsewhere",
    rules: [
      {
        num: "01",
        title: "Keep the content intact",
        body: "Preserve the original text and audio faithfully. Do not splice, omit, alter the teachings, or insert personal commentary into the source material.",
      },
      {
        num: "02",
        title: "Credit the original teaching date & source",
        body: "Always state the teacher's name, the original discourse date as recorded at the source, and attribute theartofnoting.com.",
      },
      {
        num: "03",
        title: "No unauthorized images, logos, or AI alteration",
        body: "Do not insert unapproved images, portraits of teachers, or official branding that implies an official channel, and do not use AI to alter voice, visuals, or translations without permission.",
      },
      {
        num: "04",
        title: "Strictly non-commercial",
        body: "Do not monetize, attach ads, charge fees, or use these Dhamma materials for commercial gain, fundraising, or promotional purposes.",
      },
    ],
    citationLabel: "Suggested attribution format",
    citationTemplate:
      "Source: [Discourse Title] — [Teacher Name] (Date: DD/MM/YYYY) · theartofnoting.com",
    copyLabel: "Copy",
    copiedLabel: "Copied",
    contactPrefix:
      "Requesting permission for print editions, extended excerpts, or accompanying artwork?",
    contactLink: "Contact via Forms",
    readerWhisperPrefix:
      "Free Dhamma gift · When reposting, please keep intact and credit the original teaching date ·",
    seoDescription:
      "Redistribution Policy for theartofnoting.com: free direct link sharing, keep teachings intact with original discourse date and attribution, no unauthorized edits, images, or AI alteration.",
  },
  my: {
    navLabel: "မျှဝေခြင်း စည်းမျဉ်း",
    backLabel: "တရားတော် စာကြည့်တိုက်",
    kicker: "ဓမ္မဒါန · အခမဲ့ဖြန့်ဝေခြင်း",
    title: "တရားတော် ပြန်လည်မျှဝေခြင်း စည်းမျဉ်း",
    lead: "တရားတော်များ၊ ဘာသာပြန်များနှင့် အသံဖိုင်များအားလုံးကို ဓမ္မဒါနအဖြစ် အခမဲ့မျှဝေထားပါသည်။ ဤစည်းမျဉ်းသည် ဆရာတော်ကြီးများ၏ ဟောကြားချက် မပျက်စီးစေရန်အတွက်သာ ဖြစ်ပါသည်။",
    allowTitle: "ခွင့်ပြုချက်မလိုဘဲ ချက်ချင်းမျှဝေနိုင်သည်",
    allowBody:
      "theartofnoting.com မှ မူရင်းလင့်ခ်များကို လူမှုကွန်ရက်နှင့် တရားအဖွဲ့များတွင် ခွင့်ပြုချက်မတောင်းဘဲ တိုက်ရိုက်မျှဝေနိုင်ပါသည်။",
    rulesHeading: "စာသား သို့မဟုတ် အသံဖိုင် ပြန်လည်တင်လိုပါက",
    rules: [
      {
        num: "01",
        title: "မူရင်းအကြောင်းအရာအတိုင်း ထိန်းသိမ်းပါ",
        body: "တရားတော်စာသားနှင့် အသံဖိုင်များကို ဖြတ်တောက်ခြင်း၊ ပြင်ဆင်ခြင်း၊ ကိုယ်ပိုင်ထင်မြင်ချက် ထည့်သွင်းခြင်း မပြုလုပ်ပါနှင့်။",
      },
      {
        num: "02",
        title: "ဟောကြားသည့်ရက်စွဲနှင့် မူရင်းအရင်းအမြစ် ဖော်ပြပါ",
        body: "ဆရာတော်အမည်၊ မူရင်းဟောကြားသည့်ရက်စွဲနှင့် theartofnoting.com အရင်းအမြစ်ကို အမြဲတမ်း ထင်ရှားစွာ ဖော်ပြပါ။",
      },
      {
        num: "03",
        title: "ခွင့်ပြုချက်မရှိဘဲ ဓာတ်ပုံထည့်ခြင်းနှင့် AI ပြုပြင်ခြင်း မပြုပါနှင့်",
        body: "ခွင့်ပြုချက်မရဘဲ ဓာတ်ပုံများ၊ လိုဂိုများ ထည့်သွင်းခြင်းနှင့် AI ဖြင့် အသံ/ပုံရိပ်/ဘာသာပြန် ပြုပြင်ခြင်းများ မပြုလုပ်ပါနှင့်။",
      },
      {
        num: "04",
        title: "စီးပွားရေးအကျိုးအမြတ် လုံးဝမပါဝင်ရ",
        body: "ကြော်ငြာဝင်ငွေရှာခြင်း၊ အခကြေးငွေကောက်ခံခြင်း သို့မဟုတ် စီးပွားရေးအတွက် အသုံးပြုခြင်း မပြုလုပ်ပါနှင့်။",
      },
    ],
    citationLabel: "ကိုးကားဖော်ပြရန် နမူနာပုံစံ",
    citationTemplate:
      "အရင်းအမြစ်: [တရားခေါင်းစဉ်] — [ဆရာတော်အမည်] (ရက်စွဲ: DD/MM/YYYY) · theartofnoting.com",
    copyLabel: "ကူးယူရန်",
    copiedLabel: "ကူးယူပြီး",
    contactPrefix: "စာအုပ်ပုံနှိပ်ရန် သို့မဟုတ် ဓာတ်ပုံဖြင့် တွဲဖက်အသုံးပြုရန် ခွင့်တောင်းလိုပါသလား?",
    contactLink: "ဖောင်မှတစ်ဆင့် ဆက်သွယ်ရန်",
    readerWhisperPrefix:
      "အခမဲ့ ဓမ္မဒါန · ပြန်လည်မျှဝေပါက မူရင်းအတိုင်းနှင့် ဟောကြားရက်စွဲကို ဖော်ပြပေးပါ ·",
    seoDescription:
      "theartofnoting.com တရားတော် ပြန်လည်မျှဝေခြင်း စည်းမျဉ်း (Redistribution Policy) — မူရင်းအတိုင်း ထိန်းသိမ်းခြင်းနှင့် ဟောကြားရက်စွဲ ဖော်ပြခြင်း။",
  },
};

interface RedistributionPolicySectionProps {
  locale: SiteLocale;
  onBackToDiscourses: () => void;
  /** Omitted while no contact form is available. */
  onOpenForms?: () => void;
}

export function RedistributionPolicySection({
  locale,
  onBackToDiscourses,
  onOpenForms,
}: RedistributionPolicySectionProps) {
  const copy = REDISTRIBUTION_POLICY_COPY[locale];
  const [copied, setCopied] = useState(false);

  const handleCopyCitation = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(copy.citationTemplate);
      } else {
        const ta = document.createElement("textarea");
        ta.value = copy.citationTemplate;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  };

  return (
    <section className="mx-auto max-w-[760px] px-4 py-10 sm:px-8 sm:py-14">
      <div className="space-y-8">
        {/* Quiet back link + editorial header */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={onBackToDiscourses}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.backLabel}</span>
          </button>

          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent)]">
              {copy.kicker}
            </p>
            <h1 className="mt-2 font-serif text-[28px] font-medium leading-[1.25] tracking-tight text-[var(--text-primary)] sm:text-[36px]">
              {copy.title}
            </h1>
          </div>

          <p className="text-[15px] leading-[1.75] text-[var(--text-secondary)]">
            {copy.lead}
          </p>
        </div>

        {/* Always permitted callout */}
        <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-5 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
            {copy.allowTitle}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">
            {copy.allowBody}
          </p>
        </div>

        {/* 4 concise core rules */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-2 sm:px-6">
          <p className="border-b border-[var(--border-subtle)] py-3.5 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
            {copy.rulesHeading}
          </p>
          <ol className="divide-y divide-[var(--border-subtle)]">
            {copy.rules.map((rule) => (
              <li
                key={rule.num}
                className="flex items-start gap-4 py-4 sm:py-5"
              >
                <span className="pt-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--accent)]">
                  {rule.num}
                </span>
                <div className="min-w-0 space-y-1">
                  <h2 className="text-[15px] font-semibold leading-snug text-[var(--text-primary)]">
                    {rule.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    {rule.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* 1-click Copy attribution template */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {copy.citationLabel}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyCitation()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-fill)] px-3.5 py-1.5 text-xs font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-fill-hover)]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.copiedLabel}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.copyLabel}</span>
                </>
              )}
            </button>
          </div>
          <p className="mt-3 break-words font-mono text-xs leading-relaxed text-[var(--text-primary)]">
            {copy.citationTemplate}
          </p>
        </div>

        {/* Calm permission request link */}
        {onOpenForms && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-relaxed text-[var(--text-muted)]">
            <span>{copy.contactPrefix}</span>
            <button
              type="button"
              onClick={onOpenForms}
              className="font-medium text-[var(--accent)] underline decoration-[var(--accent-border)] underline-offset-4 transition-colors hover:text-[var(--accent-hover)]"
            >
              {copy.contactLink}
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
