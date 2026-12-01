# Applications Are Open — Ready to Host & View Responses

Your deployable website lives inside the **`website/`** folder and consists of **strictly 3 files**:
- `website/index.html`
- `website/style.css`
- `website/script.js`

It is already pre-configured with your live Supabase Project URL (`https://zzgoyyslpzfgddaxelmp.supabase.co`) and Publishable Key (`sb_publishable_NYc2mxv2uWrYq17GRh7qOw_KDXyF9fv`), mapped 1:1 to your **`public.applications`** table.

---

## 1. Deploy to GitHub Pages (or Any Free Host)

1. Create a GitHub repository and push **the 3 files inside `website/`** (`index.html`, `style.css`, `script.js`) to the root of your repo (`main` branch).
   *(Do NOT push `sb_secret_...` to GitHub — it is already safely excluded from `script.js`.)*
2. Go to your repo's **Settings -> Pages -> Build and deployment -> Deploy from a branch -> `main` / `(root)` -> Save**.
3. Your live site works automatically at `https://<your-username>.github.io/<repo-name>/` with zero extra config.

*(Or drag-and-drop the `website/` folder directly onto [https://app.netlify.com/drop](https://app.netlify.com/drop) for an instant URL in 10 seconds.)*

---

## 2. How to View Submitted Responses

### Method A: Supabase Table Editor (Works Immediately — Zero Setup)
1. Open [https://supabase.com/dashboard/project/zzgoyyslpzfgddaxelmp/editor](https://supabase.com/dashboard/project/zzgoyyslpzfgddaxelmp/editor).
2. Click **`applications`** in the left table list.
3. Every submitted application appears immediately with its `created_at` timestamp and all 24 answers.

### Method B: Built-in `#admin` Private Vault (Optional In-Site Viewer)
Because `script.js` is public on GitHub, **no admin password is hardcoded in the code**. To enable `#admin` login on your live website:
1. Run these two SQL policies in **Supabase -> SQL Editor**:
   ```sql
   create policy "owner can read" on public.applications
     for select to authenticated using (true);
   create policy "owner can delete" on public.applications
     for delete to authenticated using (true);
   ```
2. In **Supabase -> Authentication -> Sign In / Providers -> Email**, turn **OFF** **"Allow new users to sign up"** and click **Save**.
3. Go to **Supabase -> Authentication -> Users -> Add user -> Create new user**, enter **your own email + password**, check **Auto Confirm User**, and click **Create user**.
4. Visit `https://your-live-site/#admin` (or tap the lock icon) and sign in with the email & password you just created.

---

## 3. Security Note
- `sb_publishable_NYc2mxv2uWrYq17GRh7qOw_KDXyF9fv` is safe for frontend browsers because your `public.applications` RLS only allows `anon` to `INSERT`.
- Never commit `sb_secret_...` to GitHub. Since your secret key was shared earlier in chat, rotate it in **Project Settings -> API Keys** whenever convenient.
