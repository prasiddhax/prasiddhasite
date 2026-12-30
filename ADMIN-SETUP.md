# Turning on prasiddha.design/admin

About 10 minutes, once. The website works normally before and during this.

## 1. Create the database
1. Go to supabase.com and create a **new project** called `prasiddha-design` (keep it separate from The Ninety Minutes). Choose the Mumbai or Singapore region.
2. Open **SQL Editor > New query**. Paste everything from `supabase/001_setup.sql` and press **Run**.
   - It uses `hiprasiddha@gmail.com` as your sign-in email. To use another one, change it near the end of the file first.
3. The result shows a **private link**. Copy it and keep it for step 4. Don't share it: it creates the admin account.
4. New query again: paste `supabase/002_current_content.sql` and press **Run**. This copies in your current projects, articles and text.

## 2. Two sign-in settings
In Supabase, under **Authentication**:
1. **Sign In / Providers > Email**: turn **Confirm email** off. This is safe here because nobody can create an account without a private invite link.
2. **URL Configuration**: set **Site URL** to `https://prasiddha.design` and add `https://prasiddha.design/**` under **Redirect URLs**.

Leave "Allow new users to sign up" **on**. Invites need it, and the database refuses anyone without one.

## 3. Connect Vercel
1. In Supabase, open **Project Settings > API** (or **API Keys**). Copy the **Project URL** and the **anon / publishable** key. Never use the `service_role` or `secret` key.
2. In Vercel, open the project, then **Settings > Environment Variables**, and add:
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_ANON_KEY` = the anon / publishable key
3. Go to **Deployments**, open the latest one and choose **Redeploy**.

## 4. Create your account
Open the private link from step 1, choose a password, and you are in. After that, sign in at `prasiddha.design/admin`.

## Who can do what
| | Admin | Editor | Author |
|---|---|---|---|
| Write articles | Yes | Yes | Own only |
| Publish, unpublish, schedule | Yes | Yes | No, sends for review |
| Portfolio and website text | Yes | Yes | No |
| Contact messages | Yes | Yes | No |
| Upload files | Yes | Yes | Yes |
| Newsletter list, people, activity | Yes | No | No |

To add someone: **People > Create invite > Copy link**, then send the link to them yourself. It works once, for that email only, for 7 days.

## Good to know
- Supabase's own email service only sends to members of your Supabase account, so "Forgot password" works for you but not for other people until you add an email service (Authentication > SMTP). Until then, remove the person and invite them again.
- Free Supabase projects pause after about a week without use. If that happens the site shows the original built-in content until you press **Restore** in Supabase.
- The "Download CV" button builds a fresh PDF from the site's content each time. Phone, languages and job title are under **Website > CV (PDF)**. Changes show up in the PDF within about 30 seconds.
- Contact messages are saved in the admin and emailed to you. See "Get messages by email" below.

## Analytics
1. Open **Admin > Analytics**, press **Copy the setup code**, paste it in **Supabase > SQL Editor** and press **Run**. (It is the file `supabase/003_analytics.sql`.)
2. Nothing to add in Vercel. Visits start counting straight away.

No cookies and no IP addresses are saved. Bots, people who ask not to be tracked, and browsers that have opened the admin are not counted. Numbers are deleted after 25 months.

## Festivals
**Admin > Festivals** controls the small festival pieces on the homepage.
- They turn on and off by themselves, by date, in Nepal time. Nothing to set up.
- Use a switch to turn one on or off yourself. **Back to automatic** undoes that.
- Moon festivals have dates saved to the end of 2031. The page warns you before they run out. Press **Dates** to change or add any.
- The drawings are in `lib/festivals.json`, the touch animations in `lib/festivalPlay.ts`.

## Show or hide the portfolio
**Admin > Portfolio** has a switch at the top for the whole portfolio, and one on each project. Hiding never deletes anything.

## Thumbnails

Every project and article makes its own thumbnail from its title. Nothing to set up, and nothing to do for each one.
To change one, open the project or article and look for **Thumbnail**: pick a template, press **Surprise me**, add a photo, or use your own picture.
The same picture is shown when someone shares the link. WhatsApp and Facebook remember old previews for a while, so a changed one can take time to appear there.

## Get messages by email
The site signs in to your Gmail (hiprasiddha@gmail.com) and sends each message from you to yourself.
1. Turn on **2-Step Verification** for that Google account.
2. Open myaccount.google.com/apppasswords, name it `prasiddha.design`, and create it. Copy the 16 letters.
3. In Vercel, **Settings > Environment Variables**, add `GMAIL_APP_PASSWORD` with those letters as the value. Keep it as a **Secret**. Do not put `VITE_` in front.
4. Redeploy, then send yourself a test message from the site.

Changing your Google password cancels the app password, so make a new one if emails stop. To use another Gmail account, also add `GMAIL_USER`.

## Robot check on the contact form (Google reCAPTCHA)
1. In Google Cloud, open **Fraud Defense > Keys > Create key**. Choose **Website**, add `prasiddha.design`, and turn on the **checkbox challenge**.
2. In Vercel, add `VITE_RECAPTCHA_SITE_KEY` (the site key, also called Key ID) and `RECAPTCHA_SECRET_KEY` (the legacy secret key, as a **Secret**).
3. Redeploy. The box appears when someone starts filling in the form, and nothing is sent without it. With either key missing, the form works without the check.
