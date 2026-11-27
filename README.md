# 🐄 গরু সমিতির হিসাব

সম্পূর্ণ অফলাইন অ্যান্ড্রয়েড অ্যাপ। সব ডাটা ফোনের ভেতরেই থাকে।

## প্রিভিউ দেখা (Android Studio লাগবে না)

**PC-তে:** `www/index.html` ফাইলে ডাবল ক্লিক করুন (Chrome বা Edge-এ খুলুন)। শুরুতে **“নমুনা ডাটা দেখুন”** চাপলে সব ফিচার ঘুরে দেখা যাবে। পরে *রিপোর্ট* ট্যাবের *“সব ডাটা মুছে ফেলুন”* দিয়ে পরিষ্কার করতে পারবেন।

**ফোনে:** `preview.bat` চালান (Node.js লাগবে)। জানালায় `ফোনে (একই Wi-Fi): http://192.168.x.x:5173` লেখা ঠিকানাটি ফোনের ব্রাউজারে খুলুন। Windows Firewall জিজ্ঞেস করলে *Private network* অনুমতি দিন।

ব্রাউজার প্রিভিউয়ের ডাটা আর অ্যাপের ডাটা আলাদা।

## APK বানানো (GitHub-এ, বিনা খরচে)

১. <https://github.com/new> থেকে একটি repository বানান (কোনো ফাইল যোগ না করে)।

repository-র **Settings → Secrets and variables → Actions → New repository secret** থেকে দুটি secret যোগ করুন: `SHOMITI_KEYSTORE_BASE64` ও `SHOMITI_KEYSTORE_PASSWORD`।

২. এই ফোল্ডারে টার্মিনাল খুলে চালান (ঠিকানাটি আপনার repository-র হবে):

```
git remote add origin https://github.com/USERNAME/goru-shomiti.git
git push -u origin main
```

৩. GitHub-এ repository-র **Actions** ট্যাবে *Build APK* চলতে দেখবেন (কয়েক মিনিট)।

৪. সবুজ ✓ হলে সেই run খুলে নিচের **Artifacts** থেকে `goru-shomiti-apk` ডাউনলোড করুন, zip খুলে APK ফোনে পাঠান।

৫. ফোনে APK খুলে *“Install unknown apps”* অনুমতি দিয়ে ইনস্টল করুন।

নতুন ভার্সন আগেরটার উপরেই ইনস্টল করুন — **আনইনস্টল করবেন না**, করলে ডাটা মুছে যাবে।

## পরিবর্তন করার পর

```
git add -A
git commit -m "কী বদলালেন"
git push
```

## ফোল্ডার পরিচিতি

| জায়গা | কাজ |
|---|---|
| `www/` | অ্যাপের মূল কোড (স্ক্রিন, হিসাব, PDF/CSV) |
| `android/` | অ্যান্ড্রয়েড প্রজেক্ট (Capacitor) |
| `.github/workflows/` | GitHub-এ APK build করার নিয়ম |
| `scripts/` | প্রিভিউ সার্ভার ও ফন্ট তৈরি |

## খেয়াল রাখবেন

- APK sign করার key repository-তে নেই; এটি আপনার PC-র `goru-shomiti-key` ফোল্ডারে ও GitHub Secrets-এ থাকে। ফোল্ডারটির একটি কপি নিরাপদ জায়গায় রাখুন। হারালে পুরোনো অ্যাপের উপর আপডেট ইনস্টল হবে না। কখনো কাউকে দেবেন না।
- মাঝে মাঝে *রিপোর্ট → ব্যাকআপ নিন* করে ফাইলটি Google Drive বা অন্য কোথাও রাখুন।
- PDF-এর পাতাগুলো ছবি হিসেবে তৈরি হয় (বাংলা ঠিক রাখার জন্য), তাই PDF-এর লেখা সিলেক্ট বা সার্চ করা যায় না। CSV Excel বা Google Sheets-এ খোলা যায়।
