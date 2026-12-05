import { getBank, DEMO_EMAIL, DEMO_PASSWORD } from '../lib/bank.js';
import { currentUser } from '../lib/http.js';
import { Dashboard, Login } from './bank-ui.js';

export default async function Page() {
  const user = await currentUser();
  if (!user) return <Login demoEmail={DEMO_EMAIL} demoPassword={DEMO_PASSWORD} />;
  return <Dashboard name={user.name} initialData={getBank().dashboard(user.id)} />;
}
