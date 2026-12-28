import { LanguageSwitcher } from './language-switcher';
import { ThemeToggle } from './theme-toggle';

export function HeaderTools() {
  return (
    <div className="header-tools">
      <LanguageSwitcher />
      <ThemeToggle />
    </div>
  );
}
