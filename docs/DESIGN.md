# Color Design System: BINUSMAYA LMS

Applied to BinusSpace using the BINUSMAYA LMS color specification: primary blue navigation (`#0090D1`, `#00527A`), orange primary actions and activity gradients (`#F3921F`, `#C96E05`), clean white/light-gray surfaces (`#FFFFFF`, `#F5F6F8`), `#E0E0E0` dividers, `#333333` / `#666666` / `#FFFFFF` typography, and semantic `#D93025` / `#7CB342` indicators.

```css
:root {
  /* Primary & Brand */
  --color-primary: #0090D1;
  --color-primary-dark: #00527A;
  --color-accent: #F3921F;
  --color-accent-dark: #C96E05;

  /* Gradients */
  --gradient-activity-card: linear-gradient(180deg, #F3921F 0%, #C96E05 100%);

  /* Neutrals */
  --bg-surface: #FFFFFF;
  --bg-subtle: #F5F6F8;
  --border-default: #E0E0E0;

  /* Typography */
  --text-primary: #333333;
  --text-secondary: #666666;
  --text-inverse: #FFFFFF;

  /* Semantic */
  --status-danger: #D93025;
  --status-success: #7CB342;
}
```
