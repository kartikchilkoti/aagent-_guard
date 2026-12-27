import './globals.css';
export const metadata = { title: 'AgentGuard', description: 'A personal firewall for your AI assistant' };
export const viewport = { width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
