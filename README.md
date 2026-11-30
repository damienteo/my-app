This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/zeit/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `src/app/[locale]/page.tsx`. The page auto-updates as you edit the file.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/zeit/next.js/) - your feedback and contributions are welcome!

## More Info

This site was created with a mixture of: React.js, Next.js, and Tailwind CSS.
Essentially, it's just Javascript (with Typescript), HTML, and CSS.
Testing is done with Jest.

CPF-forecast TODOs:

- Add tests for FE (Cypress or Playwright)
- In `tests/utils/cpf/cpfAccount.test.ts`, verify no history entry has `Category: Contribution` when salary is `0`
- In `tests/utils/cpf/cpfAccount.test.ts`, assert the exact error message string instead of comparing string length
- Remove stale housing loan / contribution TODO comments in `tests/utils/cpf/cpfAccount.test.ts`
- In `tests/utils/cpf/accounts.test.ts`, add more tests for `accrueInterest` across accounts
- Persist or share CPF Forecast inputs (`localStorage` or URL search params)

Other TODOs:

- Add Blog component
- Add GitHub Actions CI workflow (`.github/workflows/ci.yml`) for `npm test`, `tsc --noEmit`, `eslint`, and `next build`
- Add fallback provider or caching for `/api/forex`
- Use active `next-intl` locale instead of hardcoded `'en-US'` for forecast dates in `WeatherSection.tsx`
- Respect `prefers-reduced-motion` (`motion-reduce:animate-none`) on Daily Checks `animate-pulse` skeletons
- Re-test default Turbopack `next build` on future Next.js upgrades (`globals.css` panic workaround uses `--webpack`)
- Fix initial-load hydration warning for `lastUpdated` in `DailyChecksClient.tsx` (move `new Date()` into `useEffect`)
- Clean up 15 pre-existing ESLint warnings in `src/app/api/crypto/route.ts`
