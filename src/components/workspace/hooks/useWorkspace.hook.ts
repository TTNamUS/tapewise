import { useAppContext } from '../../app-shell/context/AppContext';

export const useWorkspace = () => {
  const app = useAppContext();

  return { data: { paletteHotkey: app.data.displayHotkey('CommandOrControl+K') } };
};
