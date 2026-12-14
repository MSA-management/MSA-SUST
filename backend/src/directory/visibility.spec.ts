import type { AuthUser } from '../users/user.types.js';
import { canSee } from './directory.service.js';

const member = { id: 1 } as AuthUser;
const owner = { id: 2 } as AuthUser;

describe('canSee (directory field privacy)', () => {
  it('shows Public fields to everyone', () => {
    expect(canSee('public', null, 2)).toBe(true);
    expect(canSee('public', member, 2)).toBe(true);
  });
  it('shows Members fields only to signed-in viewers', () => {
    expect(canSee('members', null, 2)).toBe(false);
    expect(canSee('members', member, 2)).toBe(true);
  });
  it('hides Hidden fields from everyone but the owner', () => {
    expect(canSee('hidden', member, 2)).toBe(false);
    expect(canSee('hidden', owner, 2)).toBe(true);
  });
});
