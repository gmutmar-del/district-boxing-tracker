"use client";

import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Search,
  Plus,
  DollarSign,
  Users,
  AlertTriangle,
  Download,
  Trash2,
  CalendarDays,
  UserPlus,
} from "lucide-react";

type MembershipType = "gym" | "class" | "both";
type PaymentStatus = "paid" | "unpaid" | "overdue";

type Member = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  plan: string | null;
  monthly_rate: number | null;
  due_day: number | null;
  status: string | null;
  membership_type: MembershipType | null;
  notes: string | null;
  joined_on: string | null;
  created_at?: string | null;
};

type Payment = {
  id: string;
  member_id: string | null;
  member_name: string | null;
  amount: number | null;
  date: string;
  method: string | null;
  note: string | null;
  created_at?: string | null;
};

type GymClass = {
  id: string;
  name: string;
  class_date: string;
  class_time: string;
  coach: string | null;
  capacity: number | null;
  notes: string | null;
  created_at?: string | null;
};

type ClassAttendance = {
  id: string;
  class_id: string;
  member_id: string;
  member_name: string | null;
  created_at?: string | null;
};

type AppData = {
  gymName: string;
  members: Member[];
  payments: Payment[];
  classes: GymClass[];
  attendance: ClassAttendance[];
};

function fmtCurrency(value: number | string | null | undefined) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(value || 0));
}

function getLocalDateParts() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return {
    year,
    month,
    day,
    isoDate: `${year}-${month}-${day}`,
    isoMonth: `${year}-${month}`,
    dayNumber: now.getDate(),
  };
}

function todayISO() {
  return getLocalDateParts().isoDate;
}

function currentMonthISO() {
  return getLocalDateParts().isoMonth;
}

function currentDayNumber() {
  return getLocalDateParts().dayNumber;
}

function isSameMonth(dateStr: string | null | undefined, monthStr: string) {
  return String(dateStr || "").slice(0, 7) === monthStr;
}

function monthOptions(count = 12) {
  const out: string[] = [];
  const d = new Date();
  d.setDate(1);

  for (let i = 0; i < count; i++) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    out.push(`${year}-${month}`);
    d.setMonth(d.getMonth() - 1);
  }

  return out;
}

function downloadCSV(
  filename: string,
  rows: (string | number | null | undefined)[][]
) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`)
        .join(",")
    )
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function DistrictBoxingClubPaymentTracker() {
  const [data, setData] = useState<AppData>({
    gymName: "District Boxing Club",
    members: [],
    payments: [],
    classes: [],
    attendance: [],
  });

  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [search, setSearch] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(currentMonthISO());
  const [memberTypeFilter, setMemberTypeFilter] =
    useState<"all" | MembershipType>("all");

  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [paymentFormOpen, setPaymentFormOpen] = useState(false);
  const [classFormOpen, setClassFormOpen] = useState(false);
  const [attendanceFormOpen, setAttendanceFormOpen] = useState(false);

  const [selectedClassId, setSelectedClassId] = useState<string>("");

  const [memberForm, setMemberForm] = useState({
    name: "",
    phone: "",
    email: "",
    plan: "Unlimited Monthly",
    monthlyRate: 180,
    dueDay: 1,
    status: "active",
    membershipType: "gym" as MembershipType,
    notes: "",
    joinedOn: todayISO(),
  });

  const [paymentForm, setPaymentForm] = useState({
    memberId: "",
    amount: "",
    date: todayISO(),
    method: "cash",
    note: "",
  });

  const [classForm, setClassForm] = useState({
    name: "",
    classDate: todayISO(),
    classTime: "18:00",
    coach: "",
    capacity: 20,
    notes: "",
  });

  const [attendanceForm, setAttendanceForm] = useState({
    classId: "",
    memberId: "",
  });

  useEffect(() => {
    async function checkUser() {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);
      setAuthLoading(false);
    }

    checkUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    async function loadData() {
      setLoading(true);

      const [membersRes, paymentsRes, classesRes, attendanceRes] =
        await Promise.all([
          supabase
            .from("members")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase.from("payments").select("*").order("date", { ascending: false }),
          supabase
            .from("classes")
            .select("*")
            .order("class_date", { ascending: false }),
          supabase
            .from("class_attendance")
            .select("*")
            .order("created_at", { ascending: false }),
        ]);

      if (
        membersRes.error ||
        paymentsRes.error ||
        classesRes.error ||
        attendanceRes.error
      ) {
        console.error(
          "Error loading data:",
          membersRes.error ||
            paymentsRes.error ||
            classesRes.error ||
            attendanceRes.error
        );
      } else {
        setData({
          gymName: "District Boxing Club",
          members: (membersRes.data as Member[]) || [],
          payments: (paymentsRes.data as Payment[]) || [],
          classes: (classesRes.data as GymClass[]) || [],
          attendance: (attendanceRes.data as ClassAttendance[]) || [],
        });
      }

      setLoading(false);
    }

    loadData();
  }, [user]);

  const members = data.members;
  const payments = data.payments;
  const classes = data.classes;
  const attendance = data.attendance;

  const memberMap = useMemo(
    () => Object.fromEntries(members.map((m) => [m.id, m])),
    [members]
  );

  const classMap = useMemo(
    () => Object.fromEntries(classes.map((c) => [c.id, c])),
    [classes]
  );

  const currentMonth = currentMonthISO();
  const currentDay = currentDayNumber();

  function matchesPaymentToMember(payment: Payment, member: Member) {
    if (payment.member_id === member.id) return true;

    if (!payment.member_id) {
      return (
        String(payment.member_name || "").trim().toLowerCase() ===
        String(member.name || "").trim().toLowerCase()
      );
    }

    return false;
  }

  function getMemberPaymentStatus(member: Member): PaymentStatus {
    if (member.status !== "active") return "unpaid";

    const paidInSelectedMonth = payments.some(
      (p) =>
        isSameMonth(p.date, selectedMonth) && matchesPaymentToMember(p, member)
    );

    if (paidInSelectedMonth) return "paid";

    const viewingCurrentMonth = selectedMonth === currentMonth;

    if (viewingCurrentMonth && currentDay > Number(member.due_day || 1)) {
      return "overdue";
    }

    return "unpaid";
  }

  function getStatusBadgeClass(status: PaymentStatus) {
    if (status === "paid") return "bg-green-600 text-white hover:bg-green-600";
    if (status === "overdue") return "bg-red-700 text-white hover:bg-red-700";
    return "bg-amber-500 text-white hover:bg-amber-500";
  }

  function getRowClass(status: PaymentStatus) {
    if (status === "paid") return "bg-green-50";
    if (status === "overdue") return "bg-red-50";
    return "bg-amber-50";
  }

  function getMembershipTypeBadgeClass(type: MembershipType | null) {
    if (type === "gym") return "bg-zinc-900 text-white hover:bg-zinc-900";
    if (type === "class") return "bg-blue-600 text-white hover:bg-blue-600";
    return "bg-purple-600 text-white hover:bg-purple-600";
  }

  const filteredMembers = useMemo(() => {
    const q = search.toLowerCase().trim();

    return members.filter((m) => {
      const matchesSearch =
        !q ||
        [m.name, m.phone, m.email, m.plan, m.status, m.membership_type].some(
          (v) => String(v || "").toLowerCase().includes(q)
        );

      const matchesType =
        memberTypeFilter === "all" || m.membership_type === memberTypeFilter;

      return matchesSearch && matchesType;
    });
  }, [members, search, memberTypeFilter]);

  const monthlyRevenue = payments
    .filter((p) => isSameMonth(p.date, selectedMonth))
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const activeMembers = members.filter((m) => m.status === "active").length;

  const overdueMembers = useMemo(() => {
    return members.filter((member) => getMemberPaymentStatus(member) === "overdue");
  }, [members, payments, selectedMonth, currentMonth, currentDay]);

  function getAttendanceForClass(classId: string) {
    return attendance.filter((a) => a.class_id === classId);
  }

  function getAvailableMembersForClass(classId: string) {
    const attendeeIds = new Set(
      attendance.filter((a) => a.class_id === classId).map((a) => a.member_id)
    );

    return members.filter(
      (m) =>
        !attendeeIds.has(m.id) &&
        m.status === "active" &&
        (m.membership_type === "class" || m.membership_type === "both")
    );
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      alert(error.message || "Login failed");
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  async function addMember(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const newMember = {
      name: memberForm.name,
      phone: memberForm.phone || null,
      email: memberForm.email || null,
      plan: memberForm.plan || null,
      monthly_rate: Number(memberForm.monthlyRate || 0),
      due_day: Number(memberForm.dueDay || 1),
      status: memberForm.status || "active",
      membership_type: memberForm.membershipType,
      notes: memberForm.notes || null,
      joined_on: memberForm.joinedOn || todayISO(),
    };

    const { data: insertedMember, error } = await supabase
      .from("members")
      .insert([newMember])
      .select()
      .single();

    if (error) {
      console.log("RAW MEMBER ERROR:", JSON.stringify(error, null, 2));
      alert(`Could not add member: ${JSON.stringify(error)}`);
      return;
    }

    setData((prev) => ({
      ...prev,
      members: [insertedMember as Member, ...prev.members],
    }));

    setMemberFormOpen(false);
    setMemberForm({
      name: "",
      phone: "",
      email: "",
      plan: "Unlimited Monthly",
      monthlyRate: 180,
      dueDay: 1,
      status: "active",
      membershipType: "gym",
      notes: "",
      joinedOn: todayISO(),
    });
  }

  async function addPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const member = memberMap[paymentForm.memberId];
    if (!member) return;

    const newPayment = {
      member_id: member.id,
      member_name: member.name,
      amount: Number(paymentForm.amount || 0),
      date: paymentForm.date,
      method: paymentForm.method,
      note: paymentForm.note || null,
    };

    const { data: insertedPayment, error } = await supabase
      .from("payments")
      .insert([newPayment])
      .select()
      .single();

    if (error) {
      console.error("Error adding payment:", error);
      alert("Could not add payment.");
      return;
    }

    setData((prev) => ({
      ...prev,
      payments: [insertedPayment as Payment, ...prev.payments],
    }));

    setPaymentFormOpen(false);
    setPaymentForm({
      memberId: "",
      amount: "",
      date: todayISO(),
      method: "cash",
      note: "",
    });
  }

  async function addClass(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const newClass = {
      name: classForm.name,
      class_date: classForm.classDate,
      class_time: classForm.classTime,
      coach: classForm.coach || null,
      capacity: Number(classForm.capacity || 20),
      notes: classForm.notes || null,
    };

    const { data: insertedClass, error } = await supabase
      .from("classes")
      .insert([newClass])
      .select()
      .single();

    if (error) {
      console.log("RAW CLASS ERROR:", JSON.stringify(error, null, 2));
      alert(`Could not add class: ${JSON.stringify(error)}`);
      return;
    }

    setData((prev) => ({
      ...prev,
      classes: [insertedClass as GymClass, ...prev.classes],
    }));

    setClassFormOpen(false);
    setClassForm({
      name: "",
      classDate: todayISO(),
      classTime: "18:00",
      coach: "",
      capacity: 20,
      notes: "",
    });
  }

  async function addAttendance(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const member = memberMap[attendanceForm.memberId];
    if (!member || !attendanceForm.classId) return;

    const alreadyExists = attendance.some(
      (a) =>
        a.class_id === attendanceForm.classId &&
        a.member_id === attendanceForm.memberId
    );

    if (alreadyExists) {
      alert("Member already added to this class.");
      return;
    }

    const newAttendance = {
      class_id: attendanceForm.classId,
      member_id: attendanceForm.memberId,
      member_name: member.name,
    };

    const { data: insertedAttendance, error } = await supabase
      .from("class_attendance")
      .insert([newAttendance])
      .select()
      .single();

    if (error) {
      console.log("RAW ATTENDANCE ERROR:", JSON.stringify(error, null, 2));
      alert(`Could not add member to class: ${JSON.stringify(error)}`);
      return;
    }

    setData((prev) => ({
      ...prev,
      attendance: [insertedAttendance as ClassAttendance, ...prev.attendance],
    }));

    setAttendanceFormOpen(false);
    setAttendanceForm({
      classId: "",
      memberId: "",
    });
  }

  async function deleteMember(id: string) {
    const { error } = await supabase.from("members").delete().eq("id", id);

    if (error) {
      console.error("Error deleting member:", error);
      alert("Could not delete member.");
      return;
    }

    setData((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== id),
      payments: prev.payments.filter((p) => p.member_id !== id),
      attendance: prev.attendance.filter((a) => a.member_id !== id),
    }));
  }

  async function removeAttendance(attendanceId: string) {
    const { error } = await supabase
      .from("class_attendance")
      .delete()
      .eq("id", attendanceId);

    if (error) {
      console.error("Error removing attendance:", error);
      alert("Could not remove attendee.");
      return;
    }

    setData((prev) => ({
      ...prev,
      attendance: prev.attendance.filter((a) => a.id !== attendanceId),
    }));
  }

  function exportPayments() {
    downloadCSV(`district-boxing-payments-${selectedMonth}.csv`, [
      ["Date", "Member", "Amount", "Method", "Note"],
      ...payments
        .filter((p) => isSameMonth(p.date, selectedMonth))
        .map((p) => [p.date, p.member_name, p.amount, p.method, p.note]),
    ]);
  }

  function exportMembers() {
    downloadCSV("district-boxing-members.csv", [
      [
        "Name",
        "Phone",
        "Email",
        "Plan",
        "Membership Type",
        "Monthly Rate",
        "Due Day",
        "Member Status",
        "Payment Status",
        "Joined On",
        "Notes",
      ],
      ...members.map((m) => [
        m.name,
        m.phone,
        m.email,
        m.plan,
        m.membership_type,
        m.monthly_rate,
        m.due_day,
        m.status,
        getMemberPaymentStatus(m),
        m.joined_on,
        m.notes,
      ]),
    ]);
  }

  if (authLoading) {
    return <div className="p-10">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-100 px-4">
        <form
          onSubmit={handleLogin}
          className="bg-white p-8 rounded-2xl shadow-md w-full max-w-sm space-y-4"
        >
          <h2 className="text-2xl font-bold text-center text-zinc-950">
            District Boxing Club
          </h2>
          <p className="text-sm text-zinc-600 text-center">Owner login</p>

          <Input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Button
            type="submit"
            className="w-full bg-red-700 hover:bg-red-800 text-white"
          >
            Login
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-100 text-zinc-950 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-zinc-950">
              District Boxing Club
            </h1>
            <p className="text-zinc-600 mt-1">
              Payments, members, and class sign-ups.
            </p>
          </div>

          <div className="flex gap-2 flex-wrap">
            <Dialog open={memberFormOpen} onOpenChange={setMemberFormOpen}>
              <DialogTrigger asChild>
                <Button className="rounded-2xl bg-red-700 hover:bg-red-800 text-white">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Member
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[95vw] max-w-xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add Member</DialogTitle>
                </DialogHeader>

                <form onSubmit={addMember} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 md:col-span-2">
                    <Label>Name</Label>
                    <Input
                      value={memberForm.name}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, name: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input
                      value={memberForm.phone}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, phone: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={memberForm.email}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, email: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Plan</Label>
                    <Input
                      value={memberForm.plan}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, plan: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Membership Type</Label>
                    <Select
                      value={memberForm.membershipType}
                      onValueChange={(v: MembershipType) =>
                        setMemberForm({ ...memberForm, membershipType: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gym">Gym</SelectItem>
                        <SelectItem value="class">Class</SelectItem>
                        <SelectItem value="both">Both</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Monthly Rate</Label>
                    <Input
                      type="number"
                      value={memberForm.monthlyRate}
                      onChange={(e) =>
                        setMemberForm({
                          ...memberForm,
                          monthlyRate: Number(e.target.value || 0),
                        })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Due Day</Label>
                    <Input
                      type="number"
                      min="1"
                      max="31"
                      value={memberForm.dueDay}
                      onChange={(e) =>
                        setMemberForm({
                          ...memberForm,
                          dueDay: Number(e.target.value || 1),
                        })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Joined On</Label>
                    <Input
                      type="date"
                      value={memberForm.joinedOn}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, joinedOn: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label>Notes</Label>
                    <Textarea
                      value={memberForm.notes}
                      onChange={(e) =>
                        setMemberForm({ ...memberForm, notes: e.target.value })
                      }
                    />
                  </div>

                  <div className="md:col-span-2 flex justify-end">
                    <Button
                      type="submit"
                      className="bg-red-700 hover:bg-red-800 text-white"
                    >
                      Save Member
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog open={paymentFormOpen} onOpenChange={setPaymentFormOpen}>
              <DialogTrigger asChild>
                <Button className="rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white">
                  <DollarSign className="w-4 h-4 mr-2" />
                  Add Payment
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                  <DialogTitle>Add Payment</DialogTitle>
                </DialogHeader>

                <form onSubmit={addPayment} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 md:col-span-2">
                    <Label>Member</Label>
                    <Select
                      value={paymentForm.memberId}
                      onValueChange={(v) =>
                        setPaymentForm({ ...paymentForm, memberId: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select member" />
                      </SelectTrigger>
                      <SelectContent>
                        {members.map((m) => (
                          <SelectItem key={m.id} value={m.id}>
                            {m.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Amount</Label>
                    <Input
                      type="number"
                      value={paymentForm.amount}
                      onChange={(e) =>
                        setPaymentForm({ ...paymentForm, amount: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Date</Label>
                    <Input
                      type="date"
                      value={paymentForm.date}
                      onChange={(e) =>
                        setPaymentForm({ ...paymentForm, date: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Method</Label>
                    <Select
                      value={paymentForm.method}
                      onValueChange={(v) =>
                        setPaymentForm({ ...paymentForm, method: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="card">Card</SelectItem>
                        <SelectItem value="zelle">Zelle</SelectItem>
                        <SelectItem value="venmo">Venmo</SelectItem>
                        <SelectItem value="check">Check</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Note</Label>
                    <Input
                      value={paymentForm.note}
                      onChange={(e) =>
                        setPaymentForm({ ...paymentForm, note: e.target.value })
                      }
                    />
                  </div>

                  <div className="md:col-span-2 flex justify-end">
                    <Button
                      type="submit"
                      className="bg-red-700 hover:bg-red-800 text-white"
                    >
                      Save Payment
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog open={classFormOpen} onOpenChange={setClassFormOpen}>
              <DialogTrigger asChild>
                <Button className="rounded-2xl bg-white border border-zinc-300 hover:bg-zinc-50 text-zinc-950">
                  <CalendarDays className="w-4 h-4 mr-2" />
                  Add Class
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                  <DialogTitle>Create Class</DialogTitle>
                </DialogHeader>

                <form onSubmit={addClass} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 md:col-span-2">
                    <Label>Class Name</Label>
                    <Input
                      value={classForm.name}
                      onChange={(e) =>
                        setClassForm({ ...classForm, name: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Date</Label>
                    <Input
                      type="date"
                      value={classForm.classDate}
                      onChange={(e) =>
                        setClassForm({ ...classForm, classDate: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Time</Label>
                    <Input
                      type="time"
                      value={classForm.classTime}
                      onChange={(e) =>
                        setClassForm({ ...classForm, classTime: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Coach</Label>
                    <Input
                      value={classForm.coach}
                      onChange={(e) =>
                        setClassForm({ ...classForm, coach: e.target.value })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Capacity</Label>
                    <Input
                      type="number"
                      value={classForm.capacity}
                      onChange={(e) =>
                        setClassForm({
                          ...classForm,
                          capacity: Number(e.target.value || 20),
                        })
                      }
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label>Notes</Label>
                    <Textarea
                      value={classForm.notes}
                      onChange={(e) =>
                        setClassForm({ ...classForm, notes: e.target.value })
                      }
                    />
                  </div>

                  <div className="md:col-span-2 flex justify-end">
                    <Button
                      type="submit"
                      className="bg-red-700 hover:bg-red-800 text-white"
                    >
                      Save Class
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            <Button
              onClick={handleLogout}
              variant="outline"
              className="border-zinc-300 bg-white hover:bg-zinc-50"
            >
              Logout
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="rounded-3xl bg-white border-zinc-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="w-4 h-4" />
                Active Members
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{activeMembers}</div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl bg-white border-zinc-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <DollarSign className="w-4 h-4" />
                Revenue ({selectedMonth})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{fmtCurrency(monthlyRevenue)}</div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl bg-white border-zinc-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="w-4 h-4" />
                Overdue This Month
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{overdueMembers.length}</div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl bg-white border-zinc-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarDays className="w-4 h-4" />
                Total Classes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{classes.length}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="members" className="space-y-4">
          <TabsList className="rounded-2xl bg-white border border-zinc-200">
            <TabsTrigger value="members">Members</TabsTrigger>
            <TabsTrigger value="payments">Payments</TabsTrigger>
            <TabsTrigger value="classes">Classes</TabsTrigger>
            <TabsTrigger value="overdue">Overdue</TabsTrigger>
          </TabsList>

          <TabsContent value="members">
            <Card className="rounded-3xl bg-white border-zinc-200 shadow-sm">
              <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <CardTitle>Members</CardTitle>
                <div className="flex gap-2 flex-wrap">
                  <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-400" />
                    <Input
                      className="pl-9"
                      placeholder="Search members"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>

                  <Select
                    value={memberTypeFilter}
                    onValueChange={(v: "all" | MembershipType) => setMemberTypeFilter(v)}
                  >
                    <SelectTrigger className="w-40 bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="gym">Gym</SelectItem>
                      <SelectItem value="class">Class</SelectItem>
                      <SelectItem value="both">Both</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button
                    variant="outline"
                    className="border-zinc-300 bg-white hover:bg-zinc-50"
                    onClick={exportMembers}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Export Members
                  </Button>
                </div>
              </CardHeader>

              <CardContent>
                {loading ? (
                  <p className="text-zinc-600">Loading members...</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Rate</TableHead>
                        <TableHead>Due Day</TableHead>
                        <TableHead>Member Status</TableHead>
                        <TableHead>Payment Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {filteredMembers.map((m) => {
                        const paymentStatus = getMemberPaymentStatus(m);

                        return (
                          <TableRow key={m.id} className={getRowClass(paymentStatus)}>
                            <TableCell>
                              <div className="font-medium">{m.name}</div>
                              <div className="text-xs text-zinc-500">
                                {m.phone || m.email || "No contact info"}
                              </div>
                            </TableCell>
                            <TableCell>{m.plan}</TableCell>
                            <TableCell>
                              <Badge
                                className={getMembershipTypeBadgeClass(
                                  m.membership_type || "gym"
                                )}
                              >
                                {m.membership_type || "gym"}
                              </Badge>
                            </TableCell>
                            <TableCell>{fmtCurrency(m.monthly_rate)}</TableCell>
                            <TableCell>{m.due_day}</TableCell>
                            <TableCell>
                              <Badge
                                className={
                                  m.status === "active"
                                    ? "bg-red-700 hover:bg-red-700 text-white"
                                    : "bg-zinc-200 text-zinc-700 hover:bg-zinc-200"
                                }
                              >
                                {m.status}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge className={getStatusBadgeClass(paymentStatus)}>
                                {paymentStatus === "paid"
                                  ? "Paid"
                                  : paymentStatus === "overdue"
                                  ? "Overdue"
                                  : "Unpaid"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteMember(m.id)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payments">
            <Card className="rounded-3xl bg-white border-zinc-200 shadow-sm">
              <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <CardTitle>Payments</CardTitle>
                <div className="flex gap-2 flex-wrap">
                  <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {monthOptions(18).map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button
                    variant="outline"
                    className="border-zinc-300 bg-white hover:bg-zinc-50"
                    onClick={exportPayments}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Export Payments
                  </Button>
                </div>
              </CardHeader>

              <CardContent>
                {loading ? (
                  <p className="text-zinc-600">Loading payments...</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Member</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead>Note</TableHead>
                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {payments
                        .filter((p) => isSameMonth(p.date, selectedMonth))
                        .map((p) => (
                          <TableRow key={p.id}>
                            <TableCell>{p.date}</TableCell>
                            <TableCell>{p.member_name}</TableCell>
                            <TableCell>{fmtCurrency(p.amount)}</TableCell>
                            <TableCell className="capitalize">{p.method}</TableCell>
                            <TableCell>{p.note}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="classes">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <Card className="rounded-3xl bg-white border-zinc-200 shadow-sm">
                <CardHeader>
                  <CardTitle>Classes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {loading && <p className="text-zinc-600">Loading classes...</p>}

                  {!loading && classes.length === 0 && (
                    <p className="text-zinc-600">No classes created yet.</p>
                  )}

                  {classes.map((gymClass) => {
                    const attendeeCount = getAttendanceForClass(gymClass.id).length;
                    const isSelected = selectedClassId === gymClass.id;

                    return (
                      <div
                        key={gymClass.id}
                        className={`rounded-2xl border p-4 shadow-sm cursor-pointer ${
                          isSelected
                            ? "border-red-300 bg-red-50"
                            : "border-zinc-200 bg-white"
                        }`}
                        onClick={() => setSelectedClassId(gymClass.id)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="font-semibold">{gymClass.name}</div>
                            <div className="text-sm text-zinc-600">
                              {gymClass.class_date} • {gymClass.class_time}
                            </div>
                            <div className="text-sm text-zinc-500">
                              Coach: {gymClass.coach || "—"}
                            </div>
                          </div>

                          <Badge className="bg-zinc-900 text-white hover:bg-zinc-900">
                            {attendeeCount}/{gymClass.capacity || 20}
                          </Badge>
                        </div>

                        {gymClass.notes && (
                          <div className="text-sm text-zinc-600 mt-2">
                            {gymClass.notes}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              <Card className="rounded-3xl bg-white border-zinc-200 shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>
                    {selectedClassId
                      ? `Attendees — ${classMap[selectedClassId]?.name || "Class"}`
                      : "Attendees"}
                  </CardTitle>

                  <Dialog open={attendanceFormOpen} onOpenChange={setAttendanceFormOpen}>
                    <DialogTrigger asChild>
                      <Button
                        className="bg-red-700 hover:bg-red-800 text-white"
                        disabled={!selectedClassId}
                        onClick={() =>
                          setAttendanceForm({
                            classId: selectedClassId,
                            memberId: "",
                          })
                        }
                      >
                        <UserPlus className="w-4 h-4 mr-2" />
                        Add Member
                      </Button>
                    </DialogTrigger>

                    <DialogContent className="sm:max-w-xl">
                      <DialogHeader>
                        <DialogTitle>Add Member to Class</DialogTitle>
                      </DialogHeader>

                      <form onSubmit={addAttendance} className="space-y-4">
                        <div className="space-y-2">
                          <Label>Class</Label>
                          <Select
                            value={attendanceForm.classId}
                            onValueChange={(v) =>
                              setAttendanceForm({ ...attendanceForm, classId: v })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select class" />
                            </SelectTrigger>
                            <SelectContent>
                              {classes.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                  {c.name} — {c.class_date} {c.class_time}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label>Member</Label>
                          <Select
                            value={attendanceForm.memberId}
                            onValueChange={(v) =>
                              setAttendanceForm({ ...attendanceForm, memberId: v })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select member" />
                            </SelectTrigger>
                            <SelectContent>
                              {getAvailableMembersForClass(attendanceForm.classId).map(
                                (m) => (
                                  <SelectItem key={m.id} value={m.id}>
                                    {m.name} ({m.membership_type || "gym"})
                                  </SelectItem>
                                )
                              )}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="flex justify-end">
                          <Button
                            type="submit"
                            className="bg-red-700 hover:bg-red-800 text-white"
                          >
                            Save Attendance
                          </Button>
                        </div>
                      </form>
                    </DialogContent>
                  </Dialog>
                </CardHeader>

                <CardContent className="space-y-3">
                  {!selectedClassId && (
                    <p className="text-zinc-600">Select a class to view attendees.</p>
                  )}

                  {selectedClassId && getAttendanceForClass(selectedClassId).length === 0 && (
                    <p className="text-zinc-600">No members added to this class yet.</p>
                  )}

                  {selectedClassId &&
                    getAttendanceForClass(selectedClassId).map((a) => (
                      <div
                        key={a.id}
                        className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-semibold">{a.member_name}</div>
                          <div className="text-sm text-zinc-500">
                            {memberMap[a.member_id]?.membership_type || "Member"} •{" "}
                            {memberMap[a.member_id]?.plan || "No plan"}
                          </div>
                        </div>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeAttendance(a.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="overdue">
            <Card className="rounded-3xl bg-white border-zinc-200 shadow-sm">
              <CardHeader>
                <CardTitle>Overdue Members</CardTitle>
              </CardHeader>

              <CardContent>
                <div className="space-y-3">
                  {loading && <p className="text-zinc-600">Loading overdue members...</p>}

                  {!loading && overdueMembers.length === 0 && (
                    <p className="text-zinc-600">No overdue members right now.</p>
                  )}

                  {overdueMembers.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold">{m.name}</div>
                        <div className="text-sm text-zinc-600">
                          {m.membership_type || "gym"} • Due day: {m.due_day} • {m.plan} •{" "}
                          {fmtCurrency(m.monthly_rate)}
                        </div>
                      </div>

                      <Badge className="bg-red-700 text-white hover:bg-red-700">
                        Overdue
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}