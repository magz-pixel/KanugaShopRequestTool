"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Save, UserPlus } from "lucide-react";
import { inviteUser, updateUserRole } from "@/lib/actions/admin-users";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatZar } from "@/lib/money";

type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: "employee" | "office_manager" | "owner";
  created_at: string;
  stats: {
    total: number;
    approvedSpend: number;
    paidOutSpend: number;
    lastAt: string | null;
  };
};

const ROLES = ["employee", "office_manager", "owner"] as const;

function InviteDialog() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number]>("employee");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="secondary">
            <UserPlus className="mr-2 h-4 w-4" />
            Invite user
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Invite user</DialogTitle>
          <DialogDescription>
            Sends a Supabase invite email. The user can set a password after joining.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          action={(fd) => {
            startTransition(async () => {
              const res = await inviteUser(fd);
              if (!res.ok) toast.error(res.message);
              else {
                toast.success(res.message);
                setEmail("");
                setFullName("");
                setRole("employee");
                setOpen(false);
              }
            });
          }}
        >
          <div className="space-y-2">
            <Label>Email</Label>
            <Input
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@kanugaauto.co.ke"
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Full name (optional)</Label>
            <Input
              name="full_name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. John Kamau"
            />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select
              name="role"
              value={role}
              onValueChange={(v) => setRole((v ?? "employee") as (typeof ROLES)[number])}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r === "office_manager" ? "office manager" : r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              Send invite
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function UsersTable({ users }: { users: ProfileRow[] }) {
  const [q, setQ] = useState("");
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return users;
    return users.filter((u) =>
      [u.email, u.full_name ?? "", u.role].some((x) => x.toLowerCase().includes(query)),
    );
  }, [users, q]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search users..."
          className="max-w-sm"
        />
        <InviteDialog />
      </div>

      <Card className="overflow-hidden border-border/70">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead className="hidden sm:table-cell">Role</TableHead>
              <TableHead className="w-[140px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <div className="text-sm font-medium">
                    {u.full_name || u.email}
                  </div>
                  <div className="text-xs text-muted-foreground">{u.email}</div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    Requests:{" "}
                    <span className="text-foreground/90 tabular-nums">{u.stats.total}</span>
                    {" · "}Approved:{" "}
                    <span className="text-foreground/90 tabular-nums">
                      {formatZar(u.stats.approvedSpend)}
                    </span>
                    {" · "}Paid out:{" "}
                    <span className="text-foreground/90 tabular-nums">
                      {formatZar(u.stats.paidOutSpend)}
                    </span>
                  </div>
                  {u.stats.lastAt ? (
                    <div className="mt-1 text-xs text-muted-foreground">
                      Last request:{" "}
                      <span className="text-foreground/90">
                        {new Date(u.stats.lastAt).toLocaleString()}
                      </span>
                    </div>
                  ) : null}
                  <div className="mt-1 text-xs text-muted-foreground sm:hidden">
                    Role: <span className="text-foreground/90">{u.role}</span>
                  </div>
                </TableCell>

                <TableCell className="hidden sm:table-cell">
                  <form
                    className="flex items-center gap-2"
                    action={(fd) => {
                      startTransition(async () => {
                        const res = await updateUserRole(fd);
                        if (!res.ok) toast.error(res.message);
                        else toast.success(res.message);
                      });
                    }}
                  >
                    <input type="hidden" name="id" value={u.id} />
                    <Select name="role" defaultValue={u.role}>
                      <SelectTrigger className="h-8 w-[160px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r === "office_manager" ? "office manager" : r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="submit" size="sm" variant="secondary" disabled={pending}>
                      <Save className="mr-2 h-4 w-4" />
                      Save
                    </Button>
                  </form>
                </TableCell>

                <TableCell className="sm:hidden text-right">
                  <form
                    action={(fd) => {
                      startTransition(async () => {
                        const res = await updateUserRole(fd);
                        if (!res.ok) toast.error(res.message);
                        else toast.success(res.message);
                      });
                    }}
                    className="flex items-center justify-end gap-2"
                  >
                    <input type="hidden" name="id" value={u.id} />
                    <Select name="role" defaultValue={u.role}>
                      <SelectTrigger className="h-8 w-[140px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r === "office_manager" ? "office manager" : r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="submit" size="sm" variant="secondary" disabled={pending}>
                      <Save className="h-4 w-4" />
                    </Button>
                  </form>
                </TableCell>
              </TableRow>
            ))}

            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                  No users match your search.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </Card>

      <div className="text-xs text-muted-foreground">
        Note: inviting users requires setting <span className="text-foreground/90">SUPABASE_SERVICE_ROLE_KEY</span> on the server.
      </div>
    </div>
  );
}

