import SignInForm from "./sign-in-form";
import styles from "./sign-in.module.css";

export const metadata = { title: "Sign in · Mused Finds" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  const { mode, error } = await searchParams;

  return (
    <main className={styles.page}>
      <section className={styles.brand}>
        <div className={styles.brandInner}>
          <img className={styles.logo} src="/brand/mused-logo-cream.png" alt="MUSED 852" />
          <h1 className={`heading ${styles.brandHeading}`}>My Finds.</h1>
          <div className={`divider ${styles.brandLine}`} />
          <p className={styles.brandText}>
            Every piece you spot on Depop, Etsy, Vinted and beyond — saved, sorted and easy to
            find again.
          </p>
        </div>
      </section>

      <section className={styles.formSide}>
        <SignInForm
          startInNewPassword={mode === "new-password"}
          linkError={error === "link"}
        />
      </section>
    </main>
  );
}
