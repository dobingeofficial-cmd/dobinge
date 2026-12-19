import { ArrowUp } from "lucide-react";
import styles from "./developer-footer.module.css";

function Credit() {
  return (
    <p className={styles.credit}>
      <span>Developed by</span>{" "}
      <strong>Danish Khan</strong>
    </p>
  );
}

export function IntroCredit() {
  return <footer className={styles.intro}><Credit /></footer>;
}

export default function DeveloperFooter({ onBackToTop }: { onBackToTop: () => void }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.divider} aria-hidden="true">
        <span />
      </div>
      <div className={styles.row}>
        <div className={styles.brand}>
          <strong>Do<span>Binge</span></strong>
          <span>Swipe. Discover. Binge.</span>
        </div>
        <Credit />
        <button data-glass="back" className={styles.top} type="button" onClick={onBackToTop}>
          Back to top
          <span><ArrowUp size={18} aria-hidden="true" /></span>
        </button>
      </div>
    </footer>
  );
}
