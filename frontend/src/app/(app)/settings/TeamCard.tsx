'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '#@/components/ui/Alert/Alert';
import { Button } from '#@/components/ui/Button/Button';
import { FormField } from '#@/components/ui/FormField/FormField';
import { Input } from '#@/components/ui/Input/Input';
import { Modal } from '#@/components/ui/Modal/Modal';

import styles from './TeamCard.module.css';
import type { TeamUser } from './types';

export interface TeamCardProps {
  users         : TeamUser[];
  currentUserId : string;
  isOwner       : boolean;
  onUsersChanged: () => void;
}

export function TeamCard( {
  users,
  currentUserId,
  isOwner,
  onUsersChanged,
}: TeamCardProps ) {
  const [
    modalOpen,
    setModalOpen
  ] = useState( false );
  const [
    name,
    setName
  ] = useState( '' );
  const [
    email,
    setEmail
  ] = useState( '' );
  const [
    submitting,
    setSubmitting
  ] = useState( false );
  const [
    formError,
    setFormError
  ] = useState<string | null>( null );
  const [
    setPasswordLink,
    setSetPasswordLink
  ] = useState<string | null>( null );
  const [
    removingId,
    setRemovingId
  ] = useState<string | null>( null );
  const [
    removeError,
    setRemoveError
  ] = useState<string | null>( null );

  function closeModal() {
    setModalOpen( false );
    setFormError( null );
    setName( '' );
    setEmail( '' );
    setSetPasswordLink( null );
  }

  async function handleInvite( event: FormEvent ) {
    event.preventDefault();
    setFormError( null );
    setSubmitting( true );

    try {
      const response = await fetch(
        '/api/users', {
          method : 'POST',
          headers: {
            'Content-Type': 'application/json' 
          },
          body: JSON.stringify( {
            name,
            email 
          } ),
        } 
      );
      const body = ( await response.json()
        .catch( () => {
          return null;
        } ) ) as {
          error?           : string;
          setPasswordToken?: string;
        } | null;

      if ( !response.ok ) {
        throw new Error( body?.error ?? 'Couldn\'t send this invite.' );
      }

      // TEMPORARY STAND-IN FOR REAL EMAIL DELIVERY — see
      // `/api/users` route's identical note. Surfacing the link directly
      // here since no email infra exists yet.
      if ( body?.setPasswordToken ) {
        setSetPasswordLink( `${ window.location.origin }/reset-password/confirm?token=${ body.setPasswordToken }`, );
      }

      onUsersChanged();
    } catch ( error ) {
      setFormError( error instanceof Error
        ? error.message
        : 'Couldn\'t send this invite.', );
    } finally {
      setSubmitting( false );
    }
  }

  async function handleRemove( userId: string ) {
    if ( !window.confirm( 'Remove this user? They\'ll lose access immediately.' ) ) {
      return;
    }

    setRemoveError( null );
    setRemovingId( userId );

    try {
      const response = await fetch(
        `/api/users/${ userId }`, {
          method: 'DELETE' 
        } 
      );

      if ( !response.ok ) {
        const body = ( await response.json()
          .catch( () => {
            return null;
          } ) ) as {
            error?: string;
          } | null;

        throw new Error( body?.error ?? 'Couldn\'t remove this user.' );
      }

      onUsersChanged();
    } catch ( error ) {
      setRemoveError( error instanceof Error
        ? error.message
        : 'Couldn\'t remove this user.', );
    } finally {
      setRemovingId( null );
    }
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h2 className={styles.title}>Team</h2>
          <span className={styles.subtitle}>Owners and managers with access</span>
        </div>
        {isOwner
          ? (
              <Button type="button" size="sm" onClick={() => {
                return setModalOpen( true );
              }}
              >
                Invite manager
              </Button>
            )
          : null}
      </div>

      {removeError
        ? (
            <Alert tone="negative" title="Couldn't remove user">
              {removeError}
            </Alert>
          )
        : null}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th aria-label="Remove" />
            </tr>
          </thead>
          <tbody>
            {users.map( ( user ) => {
              return (
                <tr key={user.id}>
                  <td className={styles.strong}>
                    {user.name}
                    {user.id === currentUserId
                      ? (
                          <span className={styles.youBadge}>You</span>
                        )
                      : null}
                  </td>
                  <td>{user.email}</td>
                  <td>
                    <span
                      className={`${ styles.roleBadge } ${
                        user.role === 'OWNER'
                          ? styles.roleOwner
                          : styles.roleManager
                      }`}
                    >
                      {user.role === 'OWNER'
                        ? 'Owner'
                        : 'Manager'}
                    </span>
                  </td>
                  <td>
                    {!isOwner || user.role === 'OWNER'
                      ? null
                      : (
                          <button
                            type="button"
                            className={styles.deleteButton}
                            aria-label={`Remove ${ user.name }`}
                            disabled={removingId === user.id}
                            onClick={() => {
                              return handleRemove( user.id );
                            }}
                          >
                            <span className="bp-icon" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        )}
                  </td>
                </tr>
              );
            } )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        title="Invite a manager"
        onClose={closeModal}
        footer={
          setPasswordLink
            ? (
                <Button type="button" onClick={closeModal}>
                  Done
                </Button>
              )
            : (
                <>
                  <Button type="button" variant="ghost" onClick={closeModal}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    form="invite-manager-form"
                    loading={submitting}
                    disabled={!name.trim() || !email.trim()}
                  >
                    Send invite
                  </Button>
                </>
              )
        }
      >
        {setPasswordLink
          ? (
              <Alert tone="positive" title="Invite created">
                No email delivery is wired up yet — share this set-password link
                with them directly: <br />
                <a href={setPasswordLink} className={styles.link}>
                  {setPasswordLink}
                </a>
              </Alert>
            )
          : (
              <form id="invite-manager-form" onSubmit={handleInvite} className={styles.form}>
                {formError
                  ? (
                      <Alert tone="negative" title="Couldn't send this invite">
                        {formError}
                      </Alert>
                    )
                  : null}
                <FormField label="Name" htmlFor="invite-name">
                  <Input
                    id="invite-name"
                    value={name}
                    onChange={( event ) => {
                      return setName( event.target.value );
                    }}
                    disabled={submitting}
                    required
                  />
                </FormField>
                <FormField label="Manager email" htmlFor="invite-email">
                  <Input
                    id="invite-email"
                    type="email"
                    icon="mail"
                    placeholder="manager@cafe.com.au"
                    value={email}
                    onChange={( event ) => {
                      return setEmail( event.target.value );
                    }}
                    disabled={submitting}
                    required
                  />
                </FormField>
              </form>
            )}
      </Modal>
    </div>
  );
}

export default TeamCard;
