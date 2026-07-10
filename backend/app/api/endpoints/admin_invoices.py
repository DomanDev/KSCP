from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.user import User
from app.schemas.invoice import InvoiceCreate, InvoiceListResponse, InvoiceRead, InvoiceUpdate
from app.services.caregiver_service import CaregiverService
from app.services.invoice_service import InvoiceService

router = APIRouter()


@router.get("", response_model=InvoiceListResponse)
def list_admin_invoices(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=100),
    status_filter: str | None = Query(default=None, alias="status", max_length=30),
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> InvoiceListResponse:
    try:
        return InvoiceService.list_admin_invoices(
            db,
            skip=skip,
            limit=limit,
            search=search,
            status=status_filter,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.post("", response_model=InvoiceRead, status_code=status.HTTP_201_CREATED)
def create_admin_invoice(
    invoice_in: InvoiceCreate,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> InvoiceRead:
    assignment = CaregiverService.get_assignment(db, invoice_in.caregiver_assignment_id)
    if assignment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    try:
        invoice = InvoiceService.create_invoice(
            db,
            assignment=assignment,
            period_start=invoice_in.period_start,
            period_end=invoice_in.period_end,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))

    return InvoiceService.build_invoice_read(db, invoice)


@router.get("/{invoice_id}", response_model=InvoiceRead)
def get_admin_invoice(
    invoice_id: UUID,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> InvoiceRead:
    invoice = InvoiceService.get_invoice(db, invoice_id)
    if invoice is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invoice not found.",
        )
    return InvoiceService.build_invoice_read(db, invoice)


@router.patch("/{invoice_id}", response_model=InvoiceRead)
def update_admin_invoice(
    invoice_id: UUID,
    invoice_in: InvoiceUpdate,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> InvoiceRead:
    invoice = InvoiceService.get_invoice(db, invoice_id)
    if invoice is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invoice not found.",
        )

    try:
        updated = InvoiceService.update_invoice(
            db,
            invoice,
            invoice_in.model_dump(exclude_unset=True),
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    return InvoiceService.build_invoice_read(db, updated)
