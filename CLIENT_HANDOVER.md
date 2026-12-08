# Your website: handover guide

**Address:** <https://techmines.github.io/designsense/>

## What was built

- 18 pages: Home, About, Services, Speciality, Portfolio, the 3D house, Contact, two case studies and nine sector pages. There is also a page for mistyped addresses.
- A 3D concept house visitors can turn and walk through.
- A project search with filters, and a project brief builder on the Contact page.
- Day and night themes, for phones, tablets and computers.

The two forms do not send anything themselves. They open the visitor's own email app with the message written, addressed to info@designsense.co.in. Nothing is stored on the website.

## What was tested

Checked on 8 December 2026, on a local copy of the finished site:

| Check | Result |
|---|---|
| Every page at phone, tablet and desktop widths, in Chrome | No missing files, script errors or sideways scrolling |
| Menus, filters, panels, forms and 3D controls, in Chrome | All passed |
| The same kinds of check in Safari's engine | 145 of 145 passed |
| Accessibility, Best Practices and SEO (Lighthouse, six pages) | 100 each |
| Opening animation on slow 4G | 1.25 seconds (was 1.53) |
| Home page download on a phone's first visit | 590 KB (was 1,038 KB) |

Not checked: Firefox, and a real phone on mobile data. No test email was sent; the forms were tested with sending blocked.

## Make a simple change

You need a GitHub account with access to the project.

**Change a sentence**

1. Open <https://github.com/TECHMINEs/designsense> and go to `src/pages`. Open the page, for example `about.html`.
2. Click the pencil, change only the words between the tags, and click **Commit changes**.
3. Ask your developer to run the build. Until then the live page stays as it was.

Do not edit the `.html` files inside `Website`. The next build replaces them.

**Add project photos**

Send your developer the photos (JPG, about 1800 pixels wide), the project name, the place, and a caption for each. The steps are in `README.md`, under "Add portfolio images".

**Change a phone number or email**

Send the new details to your developer. The exact lines are in `README.md`, under "Change contact details".

## Use your own web address

Example: `www.designsense.co.in`.

1. Where you bought the domain, add a DNS record: type **CNAME**, name `www`, value `techmines.github.io`.
2. To make the address work without `www`, add four **A** records with name `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153`.
3. On GitHub, open **Settings > Pages**, type the address under **Custom domain** and click **Save**.
4. Wait for the check to pass. It can take up to a day.
5. Tick **Enforce HTTPS**. This keeps the padlock on for every visitor, so leave it on.
6. Ask your developer to change `url` in the `SITE` block of `build.py` and rebuild.

If email already uses this domain, leave the existing MX records alone.

## Accounts and passwords

No passwords are stored in this project. Keep them in a password manager.

| Account | Used for |
|---|---|
| GitHub (TECHMINEs) | Hosting the site and its files |
| Your domain provider | The web address, if you add one |
| info@designsense.co.in | Receiving enquiries |

Turn on two-step sign-in for each. At handover, have the repository transferred to a GitHub account the studio owns: **Settings > General > Transfer ownership**. The website address changes if you do this before adding your own domain.

## If something breaks

1. Refresh the page while holding Shift, then try another phone or browser.
2. Check <https://www.githubstatus.com>. If GitHub has a problem, wait.
3. On GitHub, open **Actions**. A red cross means the last update did not publish, and the previous version is still live. Open it and click **Re-run all jobs**.
4. To undo an update, open **Actions**, pick the last update that worked and click **Re-run all jobs**. That republishes the older version. GitHub allows this for 30 days.
5. After that, ask your developer to run `git revert` on the bad change and push.
