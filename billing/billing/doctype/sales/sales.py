import frappe
from frappe.model.document import Document
import json
from frappe.utils import flt

class Sales(Document):
    def validate(self):
        total = 0
        for row in self.items:
            if not row.rate:
                item = frappe.get_doc("Item", row.item)
                row.rate = item.rate

            
            row.amount = (row.quantity or 0) * (row.rate or 0)
            total += row.amount

        self.total_amount = total



@frappe.whitelist()
def update_sales_items(docname: str, items=None):
    if isinstance(items, str):
        items = json.loads(items)

    if frappe.db.get_value("Sales", docname, "docstatus") != 1:
        frappe.throw("Only submitted Sales documents can be updated.")

   
    existing_rows = frappe.get_all(
        "Sales Item",
        filters={"parent": docname},
        fields=["name"]          
    )
    existing_name_set = {row["name"] for row in existing_rows}


    incoming_name_set = set()
    total = 0.0
    idx   = 1                       

    for row in items:
        name = row.get("name")    
        item = row.get("item")
        qty  = flt(row.get("quantity"))
        rate = flt(row.get("rate"))
        if not item:
            frappe.throw("Item is required for each sales item.")
        if qty <= 0:
            frappe.throw("Quantity must be greater than zero for item: {}".format(item))
        if rate <= 0:
            frappe.throw("Rate must be greater than zero for item: {}".format(item))
        amt  = qty * rate
        total += amt
        incoming_name_set.add(name)

        if name and name in existing_name_set:
            frappe.db.set_value("Sales Item", name, {
                "item":     item,
                "quantity": qty,
                "rate":     rate,
                "amount":   amt,
                "idx":      idx
            })
        else:
            frappe.get_doc({
                "doctype":      "Sales Item",
                "parent":       docname,
                "parenttype":   "Sales",
                "parentfield":  "items",
                "idx":          idx,
                "item":         item,
                "quantity":     qty,
                "rate":         rate,
                "amount":       amt
            }).insert()

        idx += 1

   
    rows_to_delete = existing_name_set - incoming_name_set
    if rows_to_delete:
        frappe.db.delete("Sales Item", {"name": ["in", list(rows_to_delete)]})

  
    frappe.db.set_value("Sales", docname, "total_amount", total)
    frappe.db.commit()

    return {
        "message":        "Sales items updated successfully",
        "total_amount":   total
    }

