import { useEffect, useMemo, useRef, useState } from 'react';
import Layout, { useFeedback } from '../components/Layout.jsx';
import StockTransactionModal from '../components/StockTransactionModal.jsx';
import Pagination, { usePagination } from '../components/Pagination.jsx';
import { api, getStockBadge } from '../services/api.js';

export default function InventoryPage() {
  const { notify, confirmAction } = useFeedback();
  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'safety' | 'reorder'
  const [dash, setDash] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [stockInList, setStockInList] = useState([]);
  const [stockOutList, setStockOutList] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalMode, setModalMode] = useState(null); // 'in' | 'out' | null
  const [editingTx, setEditingTx] = useState(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef(null);

  const loadAll = async () => {
    try {
      const [d, sups, custs, ins, outs] = await Promise.all([
        api.dashboard(),
        api.getSuppliers(),
        api.getCustomers(),
        api.getStockIn(),
        api.getStockOut()
      ]);
      setDash(d);
      setSuppliers(sups);
      setCustomers(custs);
      setStockInList(ins);
      setStockOutList(outs);
    } catch (err) {
      notify(err.message, 'warning');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const products = dash?.products || [];
  const abcItems = dash?.abcItems || [];

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return products.filter((p) => {
      const matchesSearch = `${p.code} ${p.name} ${p.category} ${p.supplier_name}`
        .toLowerCase()
        .includes(q);
      const matchesCategory = categoryFilter === 'All' || p.category === categoryFilter;
      const badgeLabel = getStockBadge(p.stock, p.reorder_level).label;
      const matchesStatus = statusFilter === 'All' || badgeLabel === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase();
    return abcItems.filter((p) => {
      const matchesSearch = `${p.code} ${p.name} ${p.category} ${p.size_spec || ''}`
        .toLowerCase()
        .includes(q);
      const matchesCategory = categoryFilter === 'All' || p.category === categoryFilter;
      const badgeLabel = getStockBadge(p.stock, p.reorder_level).label;
      const matchesStatus = statusFilter === 'All' || badgeLabel === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [abcItems, search, categoryFilter, statusFilter]);

  const belowReorder = useMemo(
    () =>
      abcItems.filter(
        (i) => i.stock <= (i.computed_reorder_point ?? i.reorder_level ?? 10)
      ),
    [abcItems]
  );

  const pgList = usePagination(filtered, 10);
  const pgSafety = usePagination(filteredItems, 10);
  const pgReorder = usePagination(filteredItems, 10);
  const pgBelow = usePagination(belowReorder, 10);
  const pgIn = usePagination(stockInList, 10);
  const pgOut = usePagination(stockOutList, 10);

  const exportCsv = () => {
    let header;
    let rows;
    let filename;

    if (activeTab === 'safety') {
      header = [
        'No.',
        'Category',
        'Item Name',
        'Size / Spec',
        'ABC Class',
        'Z-Score',
        'Average Daily Demand',
        'Std Dev Daily Demand (σd)',
        'Average Lead Time',
        'Std Dev Lead Time (σL)',
        'Safety Stock'
      ];
      rows = filteredItems.map((i) => [
        i.no,
        `"${i.category}"`,
        `"${i.name}"`,
        `"${i.size_spec || ''}"`,
        i.classification || 'C',
        i.z_score || 1.04,
        i.avg_daily_demand || 0,
        i.std_daily_demand || 0,
        i.avg_lead_time || 0,
        i.std_lead_time || 0,
        i.safety_stock || 0
      ]);
      filename = 'safety-stock.csv';
    } else if (activeTab === 'reorder') {
      header = [
        'No.',
        'Category',
        'Item Name',
        'Size / Spec',
        'Average Daily Demand',
        'Lead Time',
        'Safety Stock',
        'Reorder Point'
      ];
      rows = filteredItems.map((i) => [
        i.no,
        `"${i.category}"`,
        `"${i.name}"`,
        `"${i.size_spec || ''}"`,
        i.avg_daily_demand || 0,
        i.avg_lead_time || 0,
        i.safety_stock || 0,
        i.computed_reorder_point || 0
      ]);
      filename = 'reorder-point.csv';
    } else {
      header = ['Code', 'Product', 'Category', 'Supplier', 'Stock', 'Reorder Level', 'Status'];
      rows = filtered.map((p) => [
        p.code,
        `"${p.name}"`,
        p.category,
        `"${p.supplier_name}"`,
        p.stock,
        p.reorder_level,
        getStockBadge(p.stock, p.reorder_level).label
      ]);
      filename = 'shop4more-inventory.csv';
    }

    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFieldUpdate = async (item, field, rawVal) => {
    const val = Math.max(0, Number(rawVal) || 0);
    if (Number(item[field] || 0) === val) return;
    await api.updateProduct(item.id, { [field]: val });
    await loadAll();
  };

  const handleImportSafetyCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);

    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) throw new Error('CSV file is empty.');

      let imported = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        const no = cols[0] || String(i);
        const category = cols[1] || 'Sofas';
        const name = cols[2];
        if (!name) continue;
        const size_spec = cols[3] || '';
        const avg_daily_demand = Number(cols[4]) || 0;
        const std_daily_demand = Number(cols[5]) || 0;
        const avg_lead_time = Number(cols[6]) || 0;
        const std_lead_time = Number(cols[7]) || 0;

        const existing = abcItems.find(
          (p) => p.name.toLowerCase() === name.toLowerCase()
        );
        if (existing) {
          await api.updateProduct(existing.id, {
            size_spec: size_spec || existing.size_spec,
            avg_daily_demand,
            std_daily_demand,
            avg_lead_time,
            std_lead_time
          });
        } else {
          await api.createProduct({
            code: `P-${no.padStart(3, '0')}`,
            name,
            category,
            size_spec,
            supplier_name: 'Shop 4 More',
            price: 0,
            stock: 10,
            reorder_level: 5,
            annual_sales: 0,
            avg_daily_demand,
            std_daily_demand,
            avg_lead_time,
            std_lead_time
          });
        }
        imported++;
      }
      notify(`Imported ${imported} Safety Stock records.`);
      await loadAll();
    } catch (err) {
      notify(err.message, 'danger');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const nextNo =
    modalMode === 'in'
      ? `SI-${String(stockInList.length + 1).padStart(4, '0')}`
      : `SO-${String(stockOutList.length + 1).padStart(4, '0')}`;

  const handleDeleteStockIn = async (id) => {
    const ok = await confirmAction({ message: 'Are you sure you want to delete this Stock In transaction?' });
    if (!ok) return;
    await api.deleteStockIn(id);
    notify('Stock In transaction deleted.');
    await loadAll();
  };

  const handleDeleteStockOut = async (id) => {
    const ok = await confirmAction({ message: 'Are you sure you want to delete this Stock Out transaction?' });
    if (!ok) return;
    await api.deleteStockOut(id);
    notify('Stock Out transaction deleted.');
    await loadAll();
  };

  const pageFilters = useMemo(
    () => [
      { label: 'Category', value: categoryFilter, onChange: setCategoryFilter, options: categories },
      {
        label: 'Status',
        value: statusFilter,
        onChange: setStatusFilter,
        options: ['All', 'In Stock', 'Low Stock', 'Out of Stock']
      }
    ],
    [categoryFilter, statusFilter, categories]
  );

  return (
    <Layout
      title="Current Inventory"
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search Product"
      filters={pageFilters}
    >
      {/* Inventory Sub-navigation Tabs */}
      <div className="page-tabs mt-1">
        <button
          type="button"
          className={`page-tab-btn ${activeTab === 'list' ? 'active' : ''}`}
          onClick={() => setActiveTab('list')}
        >
          <i className="fas fa-boxes" />
          <span>Inventory List</span>
        </button>
        <button
          type="button"
          className={`page-tab-btn ${activeTab === 'safety' ? 'active' : ''}`}
          onClick={() => setActiveTab('safety')}
        >
          <i className="fas fa-shield-halved" />
          <span>Safety Stock</span>
        </button>
        <button
          type="button"
          className={`page-tab-btn ${activeTab === 'reorder' ? 'active' : ''}`}
          onClick={() => setActiveTab('reorder')}
        >
          <i className="fas fa-bell" />
          <span>Reorder Point</span>
        </button>
      </div>

      {/* Tab 1: Inventory List + Recent Stock In / Out */}
      {activeTab === 'list' && (
        <>
          <div className="card mt-3 p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h4 className="mb-0">Inventory List</h4>
              <div className="d-flex align-items-center gap-2 mobile-action-row">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => {
                    setEditingTx(null);
                    setModalMode('in');
                  }}
                >
                  <i className="fas fa-arrow-down me-1" />
                  Stock In
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => {
                    setEditingTx(null);
                    setModalMode('out');
                  }}
                >
                  <i className="fas fa-arrow-up me-1" />
                  Stock Out
                </button>
                <button className="btn btn-maroon" onClick={exportCsv}>
                  <i className="fas fa-file-export me-1" />
                  Export CSV
                </button>
              </div>
            </div>

            <div className="table-responsive">
              <table className="table table-hover">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Supplier</th>
                    <th>Stock</th>
                    <th>Reorder Level</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pgList.paginatedItems.map((p) => {
                    const badge = getStockBadge(p.stock, p.reorder_level);
                    return (
                      <tr key={p.id}>
                        <td>{p.code}</td>
                        <td>{p.name}</td>
                        <td>{p.category}</td>
                        <td>{p.supplier_name}</td>
                        <td>{p.stock}</td>
                        <td>{p.reorder_level}</td>
                        <td>
                          <span className={`badge ${badge.cls}`}>{badge.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination {...pgList} onPageChange={pgList.setPage} />
          </div>

          <div className="row mt-4 g-4">
            <div className="col-lg-6">
              <div className="card p-4 h-100">
                <h5 className="mb-3">Recent Stock In</h5>
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>No.</th>
                        <th>Date</th>
                        <th>Supplier</th>
                        <th>Product</th>
                        <th>Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pgIn.paginatedItems.map((t) => (
                        <tr key={t.id}>
                          <td>{t.transaction_no}</td>
                          <td>{t.transaction_date}</td>
                          <td>{t.supplier_name}</td>
                          <td>{t.product_name}</td>
                          <td>{t.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination {...pgIn} onPageChange={pgIn.setPage} />
              </div>
            </div>

            <div className="col-lg-6">
              <div className="card p-4 h-100">
                <h5 className="mb-3">Recent Stock Out</h5>
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead>
                      <tr>
                        <th>No.</th>
                        <th>Date</th>
                        <th>Customer</th>
                        <th>Product</th>
                        <th>Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pgOut.paginatedItems.map((t) => (
                        <tr key={t.id}>
                          <td>{t.transaction_no}</td>
                          <td>{t.transaction_date}</td>
                          <td>{t.customer_name}</td>
                          <td>{t.product_name}</td>
                          <td>{t.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination {...pgOut} onPageChange={pgOut.setPage} />
              </div>
            </div>
          </div>
        </>
      )}

      {/* Tab 2: Safety Stock */}
      {activeTab === 'safety' && (
        <div className="card mt-3 p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <h4 className="mb-0">Safety Stock Calculation</h4>
              <small className="text-muted">
                Safety Stock = Z × √(Lavg × σd² + davg² × σL²) &nbsp;|&nbsp; Class A: 95% (Z=1.645), B: 90% (1.28), C: 85% (1.04)
              </small>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                className="d-none"
                onChange={handleImportSafetyCsv}
              />
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={importing}
                onClick={() => fileRef.current?.click()}
              >
                <i className="fas fa-file-import me-1" />
                {importing ? 'Importing...' : 'Import CSV'}
              </button>
              <button type="button" className="btn btn-maroon btn-sm" onClick={exportCsv}>
                <i className="fas fa-file-export me-1" />
                Export CSV
              </button>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-hover">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Category</th>
                  <th>Item Name</th>
                  <th>Size / Spec</th>
                  <th>Class (Z)</th>
                  <th>Avg Daily Demand (davg)</th>
                  <th>Std Dev Demand (σd)</th>
                  <th>Avg Lead Time (Lavg)</th>
                  <th>Std Dev Lead Time (σL)</th>
                  <th>Safety Stock</th>
                </tr>
              </thead>
              <tbody>
                {pgSafety.paginatedItems.map((item) => (
                  <tr key={item.id}>
                    <td>{item.no}</td>
                    <td>{item.category}</td>
                    <td className="fw-semibold">{item.name}</td>
                    <td>{item.size_spec || '—'}</td>
                    <td>
                      <span className="badge bg-secondary">
                        {item.classification || 'C'} ({item.z_score || 1.04})
                      </span>
                    </td>
                    <td style={{ width: '120px' }}>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        className="form-control form-control-sm"
                        defaultValue={item.avg_daily_demand || 0}
                        onBlur={(e) =>
                          handleFieldUpdate(item, 'avg_daily_demand', e.target.value)
                        }
                      />
                    </td>
                    <td style={{ width: '120px' }}>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        className="form-control form-control-sm"
                        defaultValue={item.std_daily_demand || 0}
                        onBlur={(e) =>
                          handleFieldUpdate(item, 'std_daily_demand', e.target.value)
                        }
                      />
                    </td>
                    <td style={{ width: '120px' }}>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        className="form-control form-control-sm"
                        defaultValue={item.avg_lead_time || 0}
                        onBlur={(e) =>
                          handleFieldUpdate(item, 'avg_lead_time', e.target.value)
                        }
                      />
                    </td>
                    <td style={{ width: '120px' }}>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        className="form-control form-control-sm"
                        defaultValue={item.std_lead_time || 0}
                        onBlur={(e) =>
                          handleFieldUpdate(item, 'std_lead_time', e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <span className="badge bg-dark">{item.safety_stock || 0}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...pgSafety} onPageChange={pgSafety.setPage} />
        </div>
      )}

      {/* Tab 3: Reorder Point */}
      {activeTab === 'reorder' && (
        <>
          <div className="card mt-3 p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h4 className="mb-0">Reorder Point Calculation</h4>
                <small className="text-muted">
                  Reorder Point = (Average Daily Demand × Lead Time) + Safety Stock
                </small>
              </div>
              <button type="button" className="btn btn-maroon btn-sm" onClick={exportCsv}>
                <i className="fas fa-file-export me-1" />
                Export CSV
              </button>
            </div>

            <div className="table-responsive">
              <table className="table table-hover">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Category</th>
                    <th>Item Name</th>
                    <th>Size / Spec</th>
                    <th>Average Daily Demand</th>
                    <th>Lead Time</th>
                    <th>Safety Stock</th>
                    <th>Reorder Point</th>
                    <th>Current Stock</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pgReorder.paginatedItems.map((item) => {
                    const rop = item.computed_reorder_point ?? item.reorder_level ?? 0;
                    const needsReorder = item.stock <= rop;
                    return (
                      <tr key={item.id}>
                        <td>{item.no}</td>
                        <td>{item.category}</td>
                        <td className="fw-semibold">{item.name}</td>
                        <td>{item.size_spec || '—'}</td>
                        <td>{item.avg_daily_demand || 0}</td>
                        <td>{item.avg_lead_time || 0}</td>
                        <td>{item.safety_stock || 0}</td>
                        <td>
                          <span className="badge bg-dark">{rop}</span>
                        </td>
                        <td>{item.stock}</td>
                        <td>
                          <span
                            className={`badge ${
                              item.stock === 0
                                ? 'bg-danger'
                                : needsReorder
                                ? 'bg-warning text-dark'
                                : 'bg-success'
                            }`}
                          >
                            {item.stock === 0
                              ? 'Out of Stock'
                              : needsReorder
                              ? 'Reorder Now'
                              : 'OK'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination {...pgReorder} onPageChange={pgReorder.setPage} />
          </div>

          <div className="card mt-4 p-4">
            <h4>Products Below Reorder Point</h4>
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Current Stock</th>
                    <th>Reorder Point</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pgBelow.paginatedItems.map((item) => (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>{item.stock}</td>
                      <td>{item.computed_reorder_point ?? item.reorder_level}</td>
                      <td>
                        <span
                          className={`badge ${
                            item.stock === 0 ? 'bg-danger' : 'bg-warning text-dark'
                          }`}
                        >
                          {item.stock === 0 ? 'Reorder Now' : 'Low Stock'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {belowReorder.length === 0 && (
                    <tr>
                      <td colSpan="4" className="text-center text-muted">
                        All products are above reorder point.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination {...pgBelow} onPageChange={pgBelow.setPage} />
          </div>
        </>
      )}

      <StockTransactionModal
        show={Boolean(modalMode)}
        mode={modalMode || 'in'}
        initialData={editingTx}
        products={products}
        suppliers={suppliers}
        customers={customers}
        nextNo={nextNo}
        onClose={() => {
          setModalMode(null);
          setEditingTx(null);
        }}
        onSaved={loadAll}
      />
    </Layout>
  );
}
