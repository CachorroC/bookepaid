'use client';

import { useEffect, useState } from 'react';

import { Alert } from '#@/components/ui/Alert/Alert';
import { useCurrentUser } from '#@/lib/hooks/useCurrentUser';

import { BusinessProfileCard } from './BusinessProfileCard';
import { ExportCard } from './ExportCard';
import styles from './SettingsView.module.css';
import { TeamCard } from './TeamCard';
import type { BusinessSettings, TeamUser } from './types';

export function SettingsView() {
  const user = useCurrentUser();
  const isOwner = user?.role === 'OWNER';

  const [
    settings,
    setSettings
  ] = useState<BusinessSettings | null>( null );
  const [
    users,
    setUsers
  ] = useState<TeamUser[] | null>( null );
  const [
    loadError,
    setLoadError
  ] = useState<string | null>( null );

  function loadSettings() {
    fetch(
      '/api/settings', {
        cache: 'no-store' 
      } 
    )
      .then( ( response ) => {
        if ( !response.ok ) {
          throw new Error( 'Couldn\'t load your settings.' );
        }

        return response.json();
      } )
      .then( ( data: BusinessSettings ) => {
        return setSettings( data );
      } )
      .catch( () => {
        return setLoadError( 'Couldn\'t load your settings.' );
      } );
  }

  function loadUsers() {
    fetch(
      '/api/users', {
        cache: 'no-store' 
      } 
    )
      .then( ( response ) => {
        if ( !response.ok ) {
          throw new Error( 'Couldn\'t load your team.' );
        }

        return response.json();
      } )
      .then( ( data: { users: TeamUser[] } ) => {
        return setUsers( data.users );
      } )
      .catch( () => {
        return setLoadError( 'Couldn\'t load your team.' );
      } );
  }

  useEffect(
    () => {
      loadSettings();
      loadUsers();
    }, [] 
  );

  return (
    <div className="bp-stack">
      <h1 className={styles.title}>Settings</h1>

      {loadError
        ? (
            <Alert tone="negative" title="Couldn't load settings">
              {loadError}
            </Alert>
          )
        : null}

      {settings
        ? (
            <BusinessProfileCard
              settings={settings}
              isOwner={isOwner}
              onSaved={setSettings}
            />
          )
        : null}

      {users && user
        ? (
            <TeamCard
              users={users}
              currentUserId={user.id}
              isOwner={isOwner}
              onUsersChanged={loadUsers}
            />
          )
        : null}

      {isOwner
        ? <ExportCard />
        : null}
    </div>
  );
}

export default SettingsView;
