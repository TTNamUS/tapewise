import type { JSX } from 'preact';
import { Redirect, Route, Switch, useRoute } from 'wouter-preact';
import { ActivityPage } from '../pages/ActivityPage';
import { AskPage } from '../pages/AskPage';
import { SettingsPage } from '../pages/SettingsPage';
import { WorkspacePage } from '../pages/WorkspacePage';
import { LIBRARY_PATH } from '../utils/routes';

export const AppRoutes = (): JSX.Element => {
  const [onLibrary] = useRoute(LIBRARY_PATH);
  const [onRecording, params] = useRoute('/recordings/:id');

  // One element for both routes keeps the list (search, filters, scroll) while recordings change.
  if (onLibrary || onRecording) {
    return <WorkspacePage id={onRecording ? (params?.id ?? null) : null} />;
  }

  return (
    <Switch>
      <Route path='/activity'>
        <ActivityPage />
      </Route>
      <Route path='/ask'>
        <AskPage />
      </Route>
      <Route path='/settings/:section?'>
        {(params) => <SettingsPage section={params.section} />}
      </Route>
      <Route>
        <Redirect replace to='/' />
      </Route>
    </Switch>
  );
};
