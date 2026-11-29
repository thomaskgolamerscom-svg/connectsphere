import React, { useEffect, useState } from 'react';
import { subscribeMeetings } from '../../services/firestoreService';
import type { MeetingRecord } from '../../shared/types';
import { AccountSettingsTab } from './AccountSettingsTab';
import { AdminLayout, type AdminTabId } from './AdminLayout';
import { BrandingTemplatesTab } from './BrandingTemplatesTab';
import { CreateMeetingTab } from './CreateMeetingTab';
import { MeetingsListTab } from './MeetingsListTab';
import { TelegramConfigTab } from './TelegramConfigTab';

export const AdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AdminTabId>('create');
  const [editingMeeting, setEditingMeeting] = useState<MeetingRecord | null>(null);
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);

  useEffect(() => {
    const unsubMeetings = subscribeMeetings(setMeetings);
    return () => {
      unsubMeetings();
    };
  }, []);

  const handleEditMeeting = (meeting: MeetingRecord) => {
    setEditingMeeting(meeting);
    setActiveTab('create');
  };

  return (
    <AdminLayout
      activeTab={activeTab}
      onSelectTab={(tab) => {
        if (tab !== 'create') setEditingMeeting(null);
        setActiveTab(tab);
      }}
    >
      {activeTab === 'create' && (
        <CreateMeetingTab
          editingMeeting={editingMeeting}
          onClearEditing={() => setEditingMeeting(null)}
          onSaved={(saved) => setEditingMeeting(saved)}
        />
      )}

      {activeTab === 'all-meetings' && (
        <MeetingsListTab
          mode="all"
          meetings={meetings}
          onEditMeeting={handleEditMeeting}
        />
      )}

      {activeTab === 'active-meetings' && (
        <MeetingsListTab
          mode="active"
          meetings={meetings}
          onEditMeeting={handleEditMeeting}
        />
      )}

      {activeTab === 'telegram' && <TelegramConfigTab />}

      {activeTab === 'branding' && <BrandingTemplatesTab />}

      {activeTab === 'account' && <AccountSettingsTab />}
    </AdminLayout>
  );
};
