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

## Get messages by email
1. Sign up at resend.com with **hiprasiddha@gmail.com**. It must be this address: without your own verified domain, Resend only delivers to the address you signed up with.
2. Open **API Keys > Create API Key**. Name it `prasiddha.design`, choose **Sending access**, and copy the key (it starts with `re_` and is shown once).
3. In Vercel, **Settings > Environment Variables**, add `RESEND_API_KEY` with that key as the value. Keep it as a **Secret**. Do not put `VITE_` in front.
4. Redeploy, then send yourself a test message from the site. Check Spam the first time.

To send to a different address, verify prasiddha.design in Resend, then add `CONTACT_FROM` (for example `prasiddha.design <hello@prasiddha.design>`) and, if needed, `CONTACT_TO`.
