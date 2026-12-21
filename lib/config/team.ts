import { Invitation, InvitationStatus, Team } from '@/types';

export const MIN_TEAM_SIZE = 2;
export const MAX_TEAM_SIZE = 5;
export const TEAM_SIZE_RANGE = `${MIN_TEAM_SIZE}–${MAX_TEAM_SIZE}`;

export function teamCapacity(team: Team, invitations: Invitation[]) {
    const members = team.members.length;
    const pending = invitations.filter(invite => invite.status === InvitationStatus.PENDING).length;
    return {
        pending,
        full: members >= MAX_TEAM_SIZE,
        available: Math.max(0, MAX_TEAM_SIZE - members - pending),
    };
}
