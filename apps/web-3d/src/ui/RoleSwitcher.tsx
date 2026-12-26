import { useStockVerseStore, type Role } from '../state/store';

export function RoleSwitcher() {
  const role = useStockVerseStore((state) => state.role);
  const setRole = useStockVerseStore((state) => state.setRole);
  return <label className="select-control"><span>ROLE</span><select aria-label="Role" value={role} onChange={(event) => setRole(event.target.value as Role)}><option value="viewer">Viewer</option><option value="operator">Operator</option><option value="admin">Admin</option></select></label>;
}
