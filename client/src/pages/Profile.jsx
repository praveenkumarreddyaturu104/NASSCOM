import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import MainLayout from '../layouts/MainLayout';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Input from '../components/Input';
import Button from '../components/Button';
import Badge from '../components/Badge';
import { formatDate } from '../utils/format';

const Profile = () => {
  const { user, updateProfile, updatePassword } = useAuth();
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    avatar: user?.avatar || ''
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const Layout = user?.role === 'admin' ? DashboardLayout : MainLayout;

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile(profileForm);
      toast.success('Profile updated successfully');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    setSavingPassword(true);
    try {
      await updatePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      toast.success('Password updated successfully');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6 max-w-3xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">My Account</h1>
            <p className="text-sm text-slate-400 mt-1">
              Update contact details and account security preferences.
            </p>
          </div>
          <Badge variant={user?.role === 'admin' ? 'primary' : 'info'}>
            {user?.role === 'admin' ? 'Administrator' : 'Movie Fan'}
          </Badge>
        </div>

        <Card title="Personal Information" subtitle={`Account email: ${user?.email}`}>
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="flex items-center gap-4 pb-2">
              {profileForm.avatar ? (
                <img
                  src={profileForm.avatar}
                  alt={profileForm.name}
                  className="h-14 w-14 rounded-full object-cover border border-primary-500/40"
                />
              ) : (
                <div className="h-14 w-14 rounded-full bg-primary-600/15 border border-primary-500/30 flex items-center justify-center text-primary-400 text-xl font-bold">
                  {user?.name?.[0]?.toUpperCase() || 'U'}
                </div>
              )}
              <div>
                <p className="font-semibold text-white">{user?.name}</p>
                {user?.createdAt && (
                  <p className="text-xs text-slate-400">Member since {formatDate(user.createdAt)}</p>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                name="name"
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                required
              />
              <Input
                label="Phone Number"
                name="phone"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                placeholder="+91 98200 12345"
              />
            </div>

            <Input
              label="Avatar Image URL (optional)"
              name="avatar"
              value={profileForm.avatar}
              onChange={(e) => setProfileForm({ ...profileForm, avatar: e.target.value })}
              placeholder="https://..."
            />

            <div className="flex justify-end">
              <Button type="submit" disabled={savingProfile} className="gap-2">
                <UserCheck size={16} />
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </Card>

        <Card title="Change Password" subtitle="Use at least 6 characters for your new password">
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              name="currentPassword"
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
              }
              required
            />
            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="New Password"
                type="password"
                name="newPassword"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                }
                required
              />
              <Input
                label="Confirm New Password"
                type="password"
                name="confirmPassword"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                }
                required
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="secondary" disabled={savingPassword} className="gap-2">
                <KeyRound size={16} />
                {savingPassword ? 'Updating...' : 'Update Password'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </Layout>
  );
};

export default Profile;
