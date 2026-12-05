# ScamSense — Fraud Shield for India

**Spot scams before money or data is lost.**
ScamSense is a fast, privacy-first web app built for the **PromptWars "Fraud Shield: Fighting AI-Powered Scams" (India)** challenge. It helps worried citizens—especially elderly users, first-time smartphone users, students, and job seekers—check suspicious messages, screenshots, links, and phone/video calls in seconds using calm, Class-8 reading-level English.

---

## 1. Problem

Across India, scammers impersonate police, CBI, Enforcement Directorate, customs officers, banks, couriers, relatives, and employers:
- **Digital Arrest scams**: Video calls claiming an Aadhaar/parcel is linked to crime and demanding money to "clear" a case.
- **KYC & Bank Account Freeze threats**: SMS/WhatsApp messages with lookalike links (`.xyz`, `.top`) or `.apk` malware.
- **Courier & Parcel scams**: Fake FedEx, DHL, or India Post alerts demanding small customs or redelivery fees.
- **Job & Task scams**: Telegram/YouTube "like-and-earn" or upfront registration/security fees.
- **Investment scams**: "Guaranteed returns" and VIP stock/crypto groups.
- **Fake Relative / AI Voice Clone scams**: Urgent SOS messages from a "new number" asking for immediate UPI transfers.
- **UPI Collect-Request / QR traps**: Tricking victims into entering their UPI PIN to "receive" money.

Victims are panicked, rushed, and often told *"don't tell anyone"* or *"stay on the call."* Existing tools are either buried in technical jargon or require signing up.

## 2. Who It Is For

- **Elderly parents & retirees** facing intimidating "digital arrest" or KYC calls.
- **First-time smartphone & UPI users** targeted by collect-request and parcel-fee tricks.
- **Students & job seekers** targeted by fake offer letters and prepaid task scams.
- **Family members** who want a 1-click way to check a forwarded message and share warnings on WhatsApp.

## 3. Solution Overview

One calm screen (`"You did the right thing by checking."`) with **4 ways to check** suspicious content:
1. **Message / SMS**: Paste an SMS, WhatsApp forward, or email.
2. **Screenshot**: Upload an image (PNG, JPG, WEBP up to 4 MB) for multimodal AI inspection.
3. **Link / URL**: Inspect a suspicious URL statically (ScamSense **never** opens or visits the link).
4. **Caller Said**: Type what a caller said, or use browser **Speak Instead of Typing** (Web Speech API).

## 4. Architecture

```mermaid
flowchart TD
    U[User on Mobile or Desktop] --> UI["ScamSense UI (Next.js App Router)"]
    UI -->|4 Inputs + Emergency Mode + Quiz| API["POST /api/analyze (Zod + IP Rate Limit)"]
    API --> URL["Static URL Analyzer (Never Fetches Links)"]
    API --> RULES["Offline Indian Scam Rule Engine"]
    API --> MASK["Privacy Masker (Phone, Aadhaar, Card)"]
    MASK --> GEMINI["Google Gemini API (gemini-2.5-flash, JSON Schema)"]
    RULES --> MERGE["Hybrid Result Merger"]
    GEMINI -->|Success| MERGE
    GEMINI -->|Timeout / Key Missing / Error| FALLBACK["Offline Rule-Engine Fallback"]
    FALLBACK --> MERGE
    MERGE --> CARD["Structured Result Card + 1930 / Chakshu / WhatsApp"]
    UI -.->|On-device only| LS[(localStorage History)]
```

## 5. Core Features

- **Hybrid Detection Engine**:
  - **Rule Layer** (`src/lib/ruleEngine.ts` + `src/lib/urlAnalyzer.ts`): Instant, offline-capable pattern matching for Indian scam phrases, lookalike brand domains (SBI, HDFC, ICICI, Paytm, India Post, IRCTC, UIDAI, etc.), punycode, shorteners, `.apk` downloads, and suspicious TLDs—while explicitly recognizing legitimate bank OTP alerts so it does not cry wolf.
  - **AI Layer** (`src/lib/gemini.ts`): Uses `@google/genai` with `gemini-2.5-flash` (configurable via `GEMINI_MODEL`), multimodal screenshot inspection, temperature `0.2`, strict JSON schema, 1 retry on malformed JSON, and a 15-second timeout.
  - **Graceful Fallback**: If Gemini is unavailable, times out, or `GEMINI_API_KEY` is omitted, ScamSense automatically falls back to the offline rule engine and clearly displays an **Offline check** notice.
- **Structured Result Card**:
  - Verdict (`SCAM` / `SUSPICIOUS` / `LIKELY SAFE`) with icon + label (never color alone), 0–100 risk score, scam category, and confidence level.
  - **"Why we think so"**: Up to 4 red flags quoting exact suspicious phrases from the submission.
  - **"What to do RIGHT NOW"** (3 numbered steps) and **"What NOT to do"**.
  - Honest uncertainty reminder.
- **India-Specific Action Buttons**:
  - One-tap call to **1930** (`tel:1930`)
  - Direct link to **cybercrime.gov.in**
  - Direct link to **Sanchar Saathi Chakshu** (`sancharsaathi.gov.in/sfc/`)
  - **Copy Report Text** (pre-formatted summary for filing a complaint)
  - **Share Warning with Family** (WhatsApp share link)
- **Emergency Action Mode** (`"Already Shared Info or Paid?"`): Asks 2 quick questions (what happened + when) and gives an immediate Golden Hour checklist.
- **Learn-by-Example Demos**: 7 one-click sample buttons (6 real Indian scam patterns + 1 legitimate bank OTP SMS).
- **5-Question Scam-Spotting Quiz**: Friendly interactive training with instant explanations.
- **Privacy-First History**: Last 8 checks stored strictly in browser `localStorage` with a 1-click Clear button.
- **Accessibility & UX**: Deep navy + amber/gold palette, Light + Dark modes, >=18px body typography, >=48px touch targets, ARIA live regions, and keyboard focus outlines.

## 6. Tech Stack

- **Framework**: Next.js 16 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS v4 + Lucide React icons
- **Validation**: Zod
- **AI**: Google GenAI SDK (`@google/genai`) with `gemini-2.5-flash`
- **Testing**: Vitest

## 7. How Hybrid Detection Works

1. **Input validation & rate limiting**: Zod validates text length (max 5,000 chars), image type (`png`/`jpeg`/`webp`), and image size (max 4 MB). An in-memory per-IP limiter prevents abuse.
2. **Static URL inspection**: Any URL in the message or URL tab is parsed locally without network requests. Lookalike Indian brand names, punycode (`xn--`), `@` obfuscation, raw IPs, shorteners, `.apk` downloads, and risky TLDs add weighted risk points, while verified official domains (e.g. `sbi.co.in`, `cybercrime.gov.in`) are recognized safely.
3. **Rule engine**: Checks 16+ Indian scam patterns while protecting standard bank OTP/debit notifications that explicitly advise *"Do NOT share OTP with anyone."*
4. **Privacy masking + Gemini**: Phone numbers, 12-digit Aadhaar-like numbers, and 13–19 digit card numbers are masked (`[PHONE_MASKED]`, `[AADHAAR_MASKED]`, `[CARD_MASKED]`) before calling Gemini. User input is wrapped inside `<UNTRUSTED_USER_DATA>` delimiters to defend against prompt injection.
5. **Safe merge**: Rule and AI scores are combined such that confirmed rule-engine scams (score >= 60) cannot be downgraded below `SCAM`, while safe bank OTP alerts remain `LIKELY SAFE`.

## 8. Privacy & Security Decisions

- **No database, no accounts, no message storage**: Submissions exist only in memory during the API request.
- **Server-side API key**: `GEMINI_API_KEY` is read exclusively on the server and never sent to the client.
- **PII masking before AI calls**: Indian mobile numbers, Aadhaar-like numbers, and card numbers are redacted before leaving the server.
- **Zero link fetching**: Suspicious URLs are never visited or crawled by the server or client.
- **Output sanitization**: All returned strings are sanitized and rendered as plain React text (no raw HTML injection).

## 9. Honest Limitations

- **Offline screenshot limitation**: Without an active Gemini API key/connection, the offline rule engine cannot perform OCR on uploaded screenshot images and will honestly report `SUSPICIOUS` (`LOW` confidence), advising the user to paste any visible text or link.
- **In-memory rate limiting**: The simple per-IP Map resets across serverless cold starts; production deployments at scale should back it with Redis/Upstash.
- **Voice-to-text browser support**: Microphone input uses the browser Web Speech API (`SpeechRecognition`), which works best in Chromium/Chrome browsers and gracefully prompts users to type on unsupported browsers.
- **Not a legal/banking authority**: ScamSense is a decision-support tool. Users should always confirm via official banking apps or the helpline number printed on their bank card.

## 10. Setup & Environment Variables

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Add your Google AI Studio Gemini API key to `.env.local`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```
   *(Optional: If `GEMINI_API_KEY` is left empty, ScamSense still runs in offline rule-engine mode.)*
3. Install dependencies and start the development server:
   ```bash
   npm install
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000). Health check is at `/api/health`.

## 11. Running Tests

```bash
npm test
npm run lint
npm run build
```

Includes unit & API integration tests covering 17 Indian scam and safe message scenarios, URL lookalike/punycode/shortener/APK checks, PII masking, and API validation.

## 12. 60-Second Demo Script

1. **(0:00–0:10)** Open ScamSense on mobile/desktop. Point out the calm reassurance (*"You did the right thing by checking"*), privacy note, and 4 simple tabs.
2. **(0:10–0:25)** Click **"Digital Arrest Call"** demo button. Show the immediate **SCAM (100/100)** verdict, quoted red flags (*"digital arrest"*, *"RBI supervision account"*), 3 simple steps, and 1-tap **Call 1930** / **cybercrime.gov.in** / **Chakshu** / **WhatsApp Family Alert**.
3. **(0:25–0:35)** Click **"Real Bank OTP (Safe)"** demo button. Show it returns **LIKELY SAFE**, proving ScamSense does not cry wolf on genuine bank alerts.
4. **(0:35–0:50)** Open **"Already Shared Info or Paid?"** Emergency Mode, choose *"I paid money"* + *"Within the last 1 hour"*, and show the tailored Golden Hour checklist.
5. **(0:50–1:00)** Switch to **5-Q Quiz** or **Link / URL** tab (`sbi-kyc-update.xyz/login`) and highlight offline fallback + zero data storage.

## 13. Future Roadmap

- **AI Voice-Clone Detection**: Analyze forwarded WhatsApp voice notes for synthetic speech artifacts.
- **Live Call-Warning Assistant (Android)**: Real-time on-device transcript warnings during active calls with elders.
- **Indian Regional Languages**: Hindi, Tamil, Telugu, Marathi, Bengali, Gujarati, and Kannada UI + voice guidance.
- **Official Bank & NPCI Verification Hooks**: Direct verified-merchant and official customer-care directory lookups.
- **Anonymized Community Scam Database**: Crowdsourced scammer UPI IDs, numbers, and domains synced with Sanchar Saathi Chakshu trends.

## License

MIT — see [LICENSE](./LICENSE).
