import { ClientApp } from './client-app';

export const dynamic = 'force-static';

/** The whole Mini App is one client-side app. Outside Telegram it shows an "Open in Telegram" page. */
export default function Page() {
  return <ClientApp />;
}
