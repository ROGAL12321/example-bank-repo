import './styles.css';

export const metadata = {
  title: 'Brzeg Bank — bankowość demonstracyjna',
  description: 'Lokalna aplikacja szkoleniowa bankowości osobistej.',
};

export default function RootLayout({ children }) {
  return <html lang="pl"><body>{children}</body></html>;
}
