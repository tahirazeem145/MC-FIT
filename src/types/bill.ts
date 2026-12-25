export interface BillSnapshot {
  gym_name: string;
  gym_address: string;
  gym_phone: string;
  gym_email: string;
  gym_logo_url?: string | null;
  bill_number: string;
  payment_date: string;
  member_name: string;
  member_phone: string;
  plan_name: string;
  start_date: string;
  end_date: string;
  total_fee: number;
  previously_paid: number;
  current_payment: number;
  total_paid: number;
  outstanding_balance: number;
  payment_method: "cash" | "upi";
  transaction_ref?: string | null;
  collected_by: string;
  created_by_role?: "owner" | "trainer" | null;
  created_by_name?: string | null;
}
