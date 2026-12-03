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
          <div className="app-frame flex flex-col lg:h-screen lg:flex-row lg:overflow-hidden">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="app-topbar flex h-14 shrink-0 items-center justify-end border-b px-4 sm:px-6 lg:h-16">
                <LangSwitcher />
              </header>
              <main className="app-main min-h-0 flex-1 overflow-auto p-4 sm:p-6">{children}</main>
            </div>
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
