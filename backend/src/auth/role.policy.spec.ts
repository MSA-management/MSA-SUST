import { RolePolicy } from './role.policy.js';
import type { AuthUser, Role } from '../users/user.types.js';

const userWith = (role: Role) => ({ role }) as AuthUser;

describe('RolePolicy', () => {
  const policy = new RolePolicy();

  it('lets moderators and admins moderate', () => {
    expect(policy.moderate(userWith('member'))).toBe(false);
    expect(policy.moderate(userWith('moderator'))).toBe(true);
    expect(policy.moderate(userWith('admin'))).toBe(true);
    expect(policy.moderate(null)).toBe(false);
  });

  it('lets only moderators run events (admins approve them instead)', () => {
    expect(policy.runEvents(userWith('member'))).toBe(false);
    expect(policy.runEvents(userWith('moderator'))).toBe(true);
    expect(policy.runEvents(userWith('admin'))).toBe(false);
    expect(policy.runEvents(null)).toBe(false);
  });

  it('lets only admins administer', () => {
    expect(policy.administer(userWith('member'))).toBe(false);
    expect(policy.administer(userWith('moderator'))).toBe(false);
    expect(policy.administer(userWith('admin'))).toBe(true);
    expect(policy.administer(null)).toBe(false);
  });
});
