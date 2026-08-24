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
}
