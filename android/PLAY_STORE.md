# Publishing on Google Play

## 1. Create the upload key (once)

Run this on your own computer, in a folder outside this repository, and keep the file and passwords safe:

```powershell
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

In GitHub, open Settings > Secrets and variables > Actions and add:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | The file as text: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\upload.jks"))` |
| `ANDROID_KEYSTORE_PASSWORD` | The keystore password |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | The key password |

## 2. Get the bundle

Raise `versionCode` in `app/build.gradle.kts`, then run the **Android app** workflow. Download `ink-n-lens-play.aab`
from its `ink-n-lens-play-bundle` artifact. A file named `UNSIGNED` means the secrets are missing.

## 3. Data safety answers

Data is encrypted in transit, and users can delete it in the app or at `https://ink-n-lens.vercel.app/delete-account.html`.
Nothing is sold or used for advertising or analytics.

| Play data type | Collected | Shared | Notes |
| --- | --- | --- | --- |
| Name; email address; phone number | Yes | No | Account. Email or phone, not both |
| User IDs | Yes | No | Account id |
| Other user-generated content (text, stories) | Yes, processed | Sarvam AI, as a service provider | Stored only when the user reports it |
| Files and docs; photos; videos | Yes, processed | Sarvam AI, as a service provider | Not stored by us |
| Voice or sound recordings | Yes, processed | Sarvam AI, as a service provider | Not stored by us; includes voice cloning |
| App interactions (credit use) | Yes | No | Linked to the account |
| In-app search history (book search) | Yes, processed | Open Library | Sent without account details |
| Purchase history | Website only | Razorpay, on the website | The app sells nothing |

Check Sarvam AI's own retention terms before you submit, because the form asks about service providers too.

## 4. Reported AI output

Reports are in the `reports` table of the accounts database. Review them regularly:

```sql
SELECT created_at, kind, reason, content FROM reports ORDER BY created_at DESC;
```
