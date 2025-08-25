frappe.ui.form.on('Sales', {
    refresh(frm) {
        if (frm.doc.docstatus === 1) {
            frm.add_custom_button('Update Items', () => {
                show_update_dialog(frm);
            });
        }
    }
});

function show_update_dialog(frm) {
    const d = new frappe.ui.Dialog({
        title: 'Update Items',
        size: 'medium',
        fields: [
            {
                fieldtype: 'Table',
                fieldname: 'items_table',
                label: 'Items',
                cannot_add_rows: false,
                in_place_edit: true,
                reqd: 1,
                data: (frm.doc.items || []).map(r => ({
                    name:     r.name,
                    item:     r.item,
                    quantity: r.quantity,
                    rate:     r.rate,
                    amount:   r.amount
                })),
                fields: [
                    {
                        fieldtype: 'Link',
                        fieldname: 'item',
                        label: 'Item',
                        options: 'Item',
                        in_list_view: 1,
                        reqd: 1,
                        onchange: async function () {
                            const row = this.grid_row.doc;
                            if (!row.item) return;

                            try {
                                const { message } = await frappe.db.get_value(
                                    'Item', row.item, 'rate'
                                );
                                row.rate = message.rate || 0;
                            } catch (e) {
                                frappe.msgprint(__('Cannot fetch Item rate'));
                                row.rate = 0;
                            }

                            row.quantity = row.quantity || 1;
                            row.amount = row.quantity * row.rate;
                            this.grid.refresh();
                        }
                    },
                    {
                        fieldtype: 'Int',
                        fieldname: 'quantity',
                        label: 'Quantity',
                        in_list_view: 1,
                        reqd: 1,
                        onchange() {
                            const row = this.grid_row.doc;
                            row.amount = (row.quantity || 0) * (row.rate || 0);
                            this.grid.refresh();
                        }
                    },
                    {
                        fieldtype: 'Currency',
                        fieldname: 'rate',
                        label: 'Rate',
                        in_list_view: 1,
                        onchange() {
                            const row = this.grid_row.doc;
                            row.amount = (row.quantity || 0) * (row.rate || 0);
                            this.grid.refresh();
                        }
                    },
                    // {
                    //     fieldtype: 'Currency',
                    //     fieldname: 'amount',
                    //     label: 'Amount',
                    //     in_list_view: 1,
                    //     read_only: 1
                    // }
                ]
            }
        ],

        primary_action_label: 'Update',
        primary_action() {
            const items = d.fields_dict.items_table.grid.get_data();

            frappe.call({
                method: 'billing.billing.doctype.sales.sales.update_sales_items',
                args: {
                    docname: frm.doc.name,
                    items: items
                },
                freeze: true,
                freeze_message: __('Updating Items...'),
                callback: function (r) {
                    if (r.message) {
                        frm.reload_doc(); 
                        d.hide();
                        frappe.msgprint(__('Items updated successfully.'));
                    }
                }
            });
        }
    });

    d.show();
}

