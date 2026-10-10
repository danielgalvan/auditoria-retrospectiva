class NoEligibleMessageRecipientsError(ValueError):
    """A mensagem não pode ser liberada sem destinatários elegíveis."""


class InternalAuditMessageAccessError(ValueError):
    """O usuário não pertence a um grupo ativo vinculado à auditoria."""


def raise_recipient_access_error(error):
    if "ORA-20010" in str(error):
        raise InternalAuditMessageAccessError(
            "Você não pertence a nenhum grupo ativo desta auditoria."
        ) from error
