import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ProfileSyncSection from './ProfileSyncSection';
import { readProfileSyncPreference } from './profileSyncSession';
import { translations } from './translations';

const email = 'demo@example.test';
function setup(t, credentialStore, welcome = true) {
  const service = {
    requestCode: vi.fn(), requestRegistrationCode: vi.fn(),
    verifyCode: vi.fn(async () => ({account: 'demo', token: 'test'})),
  };
  const storage = { getItem: key => storage[key] ?? null, setItem: (key,value) => { storage[key] = value; } };
  function Account() {
    const [session,setSession] = React.useState(null);
    const [preference,setPreference] = React.useState(welcome ? readProfileSyncPreference(storage) : { enabled: true, account: null });
    return <ProfileSyncSection welcome={welcome} credentialStore={credentialStore} {...{session,setSession,preference,setPreference,storage,t,service}}
      trigger={open => <button onClick={open}>Open</button>}
      Modal={({children}) => children} buttonStyle={() => ({})} />;
  }
  render(<Account />);
  fireEvent.click(screen.getByText('Open'));
  return {service, storage};
}
test.each(['en','nl','ca'])('welcome sign-in enables sync only after verification (%s)', async language => {
  const t = translations[language];
  const {service, storage} = setup(t);
  expect(screen.queryByText(t.profileSyncEnable)).toBeNull();
  fireEvent.change(screen.getByLabelText(t.profileSyncEmail),{target:{value:email}});
  fireEvent.click(screen.getByText(t.profileSyncRequestCode));
  const code = await screen.findByLabelText(t.profileSyncCode);
  expect(service.requestCode).toHaveBeenCalledWith(email);
  expect(readProfileSyncPreference(storage).enabled).toBe(false);
  service.verifyCode.mockRejectedValueOnce(new Error('Invalid'));
  fireEvent.change(code,{target:{value:'123456'}});
  fireEvent.click(screen.getByText(t.profileSyncSignIn));
  await screen.findByRole('alert');
  expect(readProfileSyncPreference(storage).enabled).toBe(false);
  fireEvent.click(screen.getByText(t.profileSyncSignIn));
  await waitFor(() => expect(readProfileSyncPreference(storage).enabled).toBe(true));
  expect(service.verifyCode).toHaveBeenCalledWith(email,'123456');
  expect(screen.getByText(t.profileSyncStart)).toBeInTheDocument();
});
test('registration and cancellation never enable sync or submit a sign-in request', async () => {
  const t = translations.nl;
  const {service,storage} = setup(t);
  fireEvent.click(screen.getByText(t.profileSyncCreateAccount));
  fireEvent.change(screen.getByLabelText(t.profileSyncEmail),{target:{value:email}});
  fireEvent.click(screen.getByText(t.welcomeRegisterCode));
  await screen.findByLabelText(t.profileSyncCode);
  expect(service.requestRegistrationCode).toHaveBeenCalledWith(email);
  expect(service.requestCode).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText(t.onboardingBack));
  expect(screen.getByLabelText(t.profileSyncEmail)).toHaveValue(email);
  fireEvent.keyDown(document,{key:'Escape'});
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(readProfileSyncPreference(storage).enabled).toBe(false);
});

test.each([true, false])('Android uses the device label even when the plugin proxies unknown properties (welcome=%s)', async welcome => {
  const store = new Proxy({ available: async () => ({ available: true }) }, {
    get: (target, key) => target[key] ?? (() => {}),
  });
  const t = translations.en;
  setup(t, store, welcome);
  expect(await screen.findByText(t.profileSyncRemember)).toBeInTheDocument();
  expect(screen.queryByText(t.profileSyncRememberBrowser)).toBeNull();
});

test.each([true, false])('web keeps the browser sign-in label (welcome=%s)', async welcome => {
  const t = translations.en;
  setup(t, { browser: true, available: async () => true }, welcome);
  expect(await screen.findByText(t.profileSyncRememberBrowser)).toBeInTheDocument();
});
