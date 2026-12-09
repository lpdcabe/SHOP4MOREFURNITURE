import { useEffect, useState } from 'react';
import Layout, { useFeedback } from '../components/Layout.jsx';
import { api } from '../services/api.js';

export default function SettingsPage() {
  const { notify } = useFeedback();
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    company_name: 'Shop 4 More Furniture',
    business_address: 'Angeles City, Pampanga',
    contact_number: '0917-123-4567',
    email: 'shop4more@email.com',
    admin_name: 'Admin',
    admin_username: 'administrator',
    admin_password: 'password',
    low_stock_notification: true,
    auto_generate_code: true,
    allow_negative_inventory: false,
    theme_color: 'Maroon & White',
    language: 'English',
    time_zone: 'GMT +8 Philippines'
  });

  useEffect(() => {
    api
      .getSettings()
      .then((data) => {
        if (data && data.id) setSettings((prev) => ({ ...prev, ...data }));
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const updated = await api.updateSettings(settings);
      setSettings((prev) => ({ ...prev, ...updated }));
      notify('Settings saved to Supabase.');
    } catch (err) {
      notify(err.message, 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="System Settings">
      <div className="settings-bento">
        <section className="settings-bento-full">
          <div className="card settings-card">
            <div className="settings-card-header">
              <span className="settings-icon-badge">
                <i className="fas fa-building" />
              </span>
              <div>
                <h4>Company Information</h4>
                <p className="settings-card-subtitle">
                  Business details shown on receipts, reports, and system headers
                </p>
              </div>
            </div>

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" htmlFor="company-name">
                  Company Name
                </label>
                <input
                  id="company-name"
                  className="form-control"
                  value={settings.company_name}
                  onChange={(e) => setSettings({ ...settings, company_name: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="contact-number">
                  Contact Number
                </label>
                <input
                  id="contact-number"
                  className="form-control"
                  value={settings.contact_number}
                  onChange={(e) => setSettings({ ...settings, contact_number: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="business-address">
                  Business Address
                </label>
                <input
                  id="business-address"
                  className="form-control"
                  value={settings.business_address}
                  onChange={(e) => setSettings({ ...settings, business_address: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label" htmlFor="company-email">
                  Email
                </label>
                <input
                  id="company-email"
                  type="email"
                  className="form-control"
                  value={settings.email}
                  onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                />
              </div>
            </div>

            <div className="settings-card-footer">
              <button className="btn btn-maroon" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </section>

        <section className="settings-bento-half">
          <div className="card settings-card">
            <div className="settings-card-header">
              <span className="settings-icon-badge">
                <i className="fas fa-user-shield" />
              </span>
              <div>
                <h4>Administrator Account</h4>
                <p className="settings-card-subtitle">
                  Manage administrator profile and login credentials
                </p>
              </div>
            </div>

            <div className="row g-3">
              <div className="col-sm-6">
                <label className="form-label" htmlFor="admin-name">
                  Administrator
                </label>
                <input
                  id="admin-name"
                  className="form-control"
                  value={settings.admin_name}
                  onChange={(e) => setSettings({ ...settings, admin_name: e.target.value })}
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label" htmlFor="admin-username">
                  Username
                </label>
                <input
                  id="admin-username"
                  className="form-control"
                  value={settings.admin_username}
                  onChange={(e) => setSettings({ ...settings, admin_username: e.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="form-label" htmlFor="admin-password">
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  className="form-control"
                  value={settings.admin_password || ''}
                  onChange={(e) => setSettings({ ...settings, admin_password: e.target.value })}
                />
              </div>
            </div>

            <div className="settings-card-footer">
              <button className="btn btn-maroon" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Update Account'}
              </button>
            </div>
          </div>
        </section>

        <section className="settings-bento-half">
          <div className="card settings-card">
            <div className="settings-card-header">
              <span className="settings-icon-badge">
                <i className="fas fa-boxes" />
              </span>
              <div>
                <h4>Inventory Settings</h4>
                <p className="settings-card-subtitle">
                  Configure stock notifications and product code rules
                </p>
              </div>
            </div>

            <div className="settings-toggle-list">
              <div className="settings-toggle-row">
                <div>
                  <label className="settings-toggle-title" htmlFor="low-stock-notification">
                    Low Stock Notification
                  </label>
                  <span className="settings-toggle-desc">
                    Alert when items fall below safety stock
                  </span>
                </div>
                <div className="form-check form-switch">
                  <input
                    id="low-stock-notification"
                    className="form-check-input"
                    type="checkbox"
                    checked={settings.low_stock_notification}
                    onChange={(e) =>
                      setSettings({ ...settings, low_stock_notification: e.target.checked })
                    }
                  />
                </div>
              </div>

              <div className="settings-toggle-row">
                <div>
                  <label className="settings-toggle-title" htmlFor="auto-generate-code">
                    Auto Generate Product Code
                  </label>
                  <span className="settings-toggle-desc">
                    Automatically assign SKUs to new furniture items
                  </span>
                </div>
                <div className="form-check form-switch">
                  <input
                    id="auto-generate-code"
                    className="form-check-input"
                    type="checkbox"
                    checked={settings.auto_generate_code}
                    onChange={(e) =>
                      setSettings({ ...settings, auto_generate_code: e.target.checked })
                    }
                  />
                </div>
              </div>

              <div className="settings-toggle-row">
                <div>
                  <label className="settings-toggle-title" htmlFor="allow-negative-inventory">
                    Allow Negative Inventory
                  </label>
                  <span className="settings-toggle-desc">
                    Permit stock-out transactions when quantity is zero
                  </span>
                </div>
                <div className="form-check form-switch">
                  <input
                    id="allow-negative-inventory"
                    className="form-check-input"
                    type="checkbox"
                    checked={settings.allow_negative_inventory}
                    onChange={(e) =>
                      setSettings({ ...settings, allow_negative_inventory: e.target.checked })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="settings-card-footer">
              <button className="btn btn-maroon" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Inventory Settings'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}
