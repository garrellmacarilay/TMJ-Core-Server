import { supabase } from '../../../config/supabase'

export class AuthService {
  async checkDatabaseConnection() {
    const { data, error } = await supabase
      .from('test_connection')
      .select('*')
      .limit(1)

    if (error) {
      throw new Error(error.message)
    }

    return data
  }

  /**
   * Check if user needs to change password on first login
   * Returns true if password_changed_at is null (first login)
   */
  async needsPasswordChange(userId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('profiles')
      .select('password_changed_at')
      .eq('id', userId)
      .single()

    if (error) {
      throw new Error(error.message)
    }

    // If password_changed_at is null, user needs to change password
    return data?.password_changed_at === null
  }

  /**
   * Update user's password and set password_changed_at timestamp
   * This uses Supabase Admin API to update the user's password
   */
  async changePassword(userId: string, newPassword: string): Promise<void> {
    const { error: updateError } = await supabase.auth.admin.updateUserById(userId, {
      password: newPassword,
    })

    if (updateError) {
      throw new Error(updateError.message)
    }

    // Update the password_changed_at timestamp
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ password_changed_at: new Date().toISOString() })
      .eq('id', userId)

    if (profileError) {
      throw new Error(profileError.message)
    }
  }
}
