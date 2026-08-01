'use client';

import { useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';

import { Alert } from '#@/components/ui/Alert/Alert';
import { Button } from '#@/components/ui/Button/Button';
import { FormField } from '#@/components/ui/FormField/FormField';
import { Input } from '#@/components/ui/Input/Input';
import { Select } from '#@/components/ui/Select/Select';
import { RESTAURANT_TYPE_OPTIONS,
  fieldErrorsFrom,
  signinSchema,
  signupSchema, } from '#@/lib/validation/auth';

import styles from './LoginForm.module.css';

type Mode = 'signin' | 'signup';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get( 'callbackUrl' ) || '/dashboard';

  // Lets the landing page's "Start free" CTA deep-link straight to the
  // signup tab via `?mode=signup`, same lazy-initializer pattern as
  // `formNotice` below.
  const [
    mode,
    setMode
  ] = useState<Mode>( () => {
    return searchParams.get( 'mode' ) === 'signup'
      ? 'signup'
      : 'signin';
  }, );
  const isSignUp = mode === 'signup';

  const [
    businessName,
    setBusinessName
  ] = useState( '' );
  const [
    businessType,
    setBusinessType
  ] = useState( RESTAURANT_TYPE_OPTIONS[ 0 ].value, );
  const [
    ownerName,
    setOwnerName
  ] = useState( '' );
  const [
    email,
    setEmail
  ] = useState( '' );
  const [
    password,
    setPassword
  ] = useState( '' );

  const [
    fieldErrors,
    setFieldErrors
  ] = useState<Record<string, string>>( {} );
  const [
    formError,
    setFormError
  ] = useState<string | null>( null );
  // Derived directly from the URL (no effect needed): set once on first
  // render when redirected here from a successful password reset.
  const [
    formNotice,
    setFormNotice
  ] = useState<string | null>( () => {
    return searchParams.get( 'reset' ) === 'success'
      ? 'Password reset. Sign in with your new password.'
      : null;
  }, );
  const [
    submitting,
    setSubmitting
  ] = useState( false );

  function switchMode( next: Mode ) {
    setMode( next );
    setFieldErrors( {} );
    setFormError( null );
    setFormNotice( null );
  }

  async function handleSubmit( event: FormEvent<HTMLFormElement> ) {
    event.preventDefault();
    setFormError( null );
    setFormNotice( null );

    if ( isSignUp ) {
      const parsed = signupSchema.safeParse( {
        businessName,
        businessType,
        ownerName,
        email,
        password,
      } );

      if ( !parsed.success ) {
        setFieldErrors( fieldErrorsFrom( parsed.error ) );

        return;
      }

      setFieldErrors( {} );
      setSubmitting( true );

      try {
        const response = await fetch(
          '/api/auth/signup', {
            method : 'POST',
            headers: {
              'Content-Type': 'application/json' 
            },
            body: JSON.stringify( parsed.data ),
          } 
        );

        if ( !response.ok ) {
          const body = ( await response.json()
            .catch( () => {
              return null;
            } ) ) as {
              error?: string;
            } | null;
          setFormError( body?.error ?? 'Could not create your account. Please try again.', );
          setSubmitting( false );

          return;
        }

        // Sign-up succeeds with a password the user just set — auto sign
        // them in and continue straight to onboarding (S5, not yet built —
        // acceptable to route there now per the S4 brief).
        const signInResult = await signIn(
          'credentials', {
            email   : parsed.data.email,
            password: parsed.data.password,
            redirect: false,
          } 
        );

        if ( signInResult?.error ) {
          switchMode( 'signin' );
          setFormNotice( 'Account created. Please sign in.' );
          setSubmitting( false );

          return;
        }

        router.push( '/onboarding' );
      } catch {
        setFormError( 'Something went wrong. Please try again.' );
        setSubmitting( false );
      }

      return;
    }

    const parsed = signinSchema.safeParse( {
      email,
      password 
    } );

    if ( !parsed.success ) {
      setFieldErrors( fieldErrorsFrom( parsed.error ) );

      return;
    }

    setFieldErrors( {} );
    setSubmitting( true );

    try {
      const result = await signIn(
        'credentials', {
          email   : parsed.data.email,
          password: parsed.data.password,
          redirect: false,
        } 
      );

      if ( result?.error ) {
        if ( result.code === 'MUST_RESET_PASSWORD' ) {
          router.push( `/reset-password?email=${ encodeURIComponent( parsed.data.email ) }`, );

          return;
        }

        setFormError( 'Incorrect email or password.' );
        setSubmitting( false );

        return;
      }

      router.push( callbackUrl );
    } catch {
      setFormError( 'Something went wrong. Please try again.' );
      setSubmitting( false );
    }
  }

  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.title}>
          {isSignUp
            ? 'Create your account'
            : 'Welcome back'}
        </h1>
        <p className={styles.subtitle}>
          {isSignUp
            ? 'Tell us about your business — your first dashboard is about a minute away.'
            : 'Sign in to pick up where you left off.'}
        </p>
      </div>

      <div className={styles.segment} role="tablist" aria-label="Auth mode">
        <Button
          type="button"
          size="sm"
          variant="segment"
          active={!isSignUp}
          role="tab"
          aria-selected={!isSignUp}
          onClick={() => {
            return switchMode( 'signin' );
          }}
        >
          Sign in
        </Button>
        <Button
          type="button"
          size="sm"
          variant="segment"
          active={isSignUp}
          role="tab"
          aria-selected={isSignUp}
          onClick={() => {
            return switchMode( 'signup' );
          }}
        >
          Create account
        </Button>
      </div>

      {formNotice
        ? (
            <Alert tone="positive" title="Success">
              {formNotice}
            </Alert>
          )
        : null}
      {formError
        ? (
            <Alert tone="negative" title="Couldn't continue">
              {formError}
            </Alert>
          )
        : null}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {isSignUp
          ? (
              <div className={styles.fieldGroup}>
                <FormField
                  label="Business name"
                  htmlFor="biz"
                  required
                  error={fieldErrors.businessName}
                >
                  <Input
                    id="biz"
                    icon="storefront"
                    placeholder="Hale & Hearty"
                    autoComplete="organization"
                    value={businessName}
                    onChange={( event ) => {
                      return setBusinessName( event.target.value );
                    }}
                    disabled={submitting}
                  />
                </FormField>
                <FormField
                  label="Restaurant type"
                  htmlFor="rtype"
                  required
                  error={fieldErrors.businessType}
                >
                  <Select
                    id="rtype"
                    options={RESTAURANT_TYPE_OPTIONS}
                    value={businessType}
                    onChange={( event ) => {
                      return setBusinessType( event.target.value );
                    }}
                    disabled={submitting}
                  />
                </FormField>
                <FormField
                  label="Owner full name"
                  htmlFor="oname"
                  required
                  error={fieldErrors.ownerName}
                >
                  <Input
                    id="oname"
                    icon="person"
                    placeholder="Jo Martins"
                    autoComplete="name"
                    value={ownerName}
                    onChange={( event ) => {
                      return setOwnerName( event.target.value );
                    }}
                    disabled={submitting}
                  />
                </FormField>
              </div>
            )
          : null}

        <div className={styles.fieldGroup}>
          <FormField
            label="Work email"
            htmlFor="email"
            required
            error={fieldErrors.email}
          >
            <Input
              id="email"
              type="email"
              icon="mail"
              placeholder="you@cafe.com.au"
              autoComplete="email"
              value={email}
              onChange={( event ) => {
                return setEmail( event.target.value );
              }}
              disabled={submitting}
            />
          </FormField>
          <FormField
            label="Password"
            htmlFor="pw"
            required
            error={fieldErrors.password}
          >
            <Input
              id="pw"
              type="password"
              icon="lock"
              placeholder="••••••••"
              autoComplete={isSignUp
                ? 'new-password'
                : 'current-password'}
              value={password}
              onChange={( event ) => {
                return setPassword( event.target.value );
              }}
              disabled={submitting}
            />
          </FormField>
          {!isSignUp
            ? (
                <a href="/reset-password" className={styles.forgotLink}>
                  Forgot password?
                </a>
              )
            : null}
          <Button type="submit" size="lg" block loading={submitting}>
            {isSignUp
              ? 'Create account'
              : 'Sign in'}
          </Button>
        </div>
      </form>

      <p className={styles.footer}>
        {isSignUp
          ? 'Already have an account? '
          : 'New to BookePaid? '}
        <a
          href="#"
          onClick={( event ) => {
            event.preventDefault();
            switchMode( isSignUp
              ? 'signin'
              : 'signup' );
          }}
        >
          {isSignUp
            ? 'Sign in'
            : 'Create an account'}
        </a>
      </p>
    </>
  );
}

export default LoginForm;
