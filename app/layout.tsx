import type { Metadata } from 'next';
import './globals.css';
import { LangSwitcher } from '@/components/LangSwitcher';
import { Sidebar } from '@/components/Sidebar';
import { LanguageProvider } from '@/i18n/LanguageProvider';

export const metadata: Metadata = {
  title: 'Salon-AX',
  description: 'Salon business management',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh">
      <body>
        <LanguageProvider>
          <div className="flex h-screen overflow-hidden bg-stone-50">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="flex h-16 shrink-0 items-center justify-end border-b border-stone-200 bg-white px-6">
                <LangSwitcher />
              </header>
              <main className="flex-1 overflow-auto p-6">{children}</main>
            </div>
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
