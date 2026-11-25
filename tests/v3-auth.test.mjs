import test from 'node:test'
import assert from 'node:assert/strict'
import { createAuthRepository } from '../src-v3/data/authRepository.js'

test('auth repository delegates signup and signin without exposing the client to UI', async () => {
  const calls = []
  const fakeClient = {
    auth: {
      signUp: async (payload) => {
        calls.push(['signup', payload])
        return { data: { session: null, user: { id: 'user-1' } }, error: null }
      },
      signInWithPassword: async (payload) => {
        calls.push(['signin', payload])
        return { data: { session: { user: { id: 'user-1' } } }, error: null }
      },
      signOut: async () => ({ error: null }),
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  }
  const auth = createAuthRepository(fakeClient)
  const signup = await auth.signUp(' learner@example.com ', 'password123')
  const signin = await auth.signIn(' learner@example.com ', 'password123')
  assert.equal(signup.user.id, 'user-1')
  assert.equal(signin.user.id, 'user-1')
  assert.equal(calls[0][1].email, 'learner@example.com')
  assert.equal(calls[1][1].email, 'learner@example.com')
})
