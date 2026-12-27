-- PayloadPulse Row-Level Security (RLS) policies for Supabase Postgres.
-- Server routes (/api/ingest, /api/cron/cleanup, /api/webhooks/billing) run with
-- a scoped service-role DB connection and strictly filter by verified project/org ID.

CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE org_id = target_org_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_owner(target_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE org_id = target_org_id
      AND user_id = auth.uid()
      AND role = 'owner'
  );
$$;

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drift_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alert_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alert_deliveries ENABLE ROW LEVEL SECURITY;

-- organizations
CREATE POLICY "org_select_member" ON public.organizations
  FOR SELECT USING (public.is_org_member(id));
CREATE POLICY "org_update_owner" ON public.organizations
  FOR UPDATE USING (public.is_org_owner(id));

-- organization_members
CREATE POLICY "org_members_select_member" ON public.organization_members
  FOR SELECT USING (public.is_org_member(org_id));
CREATE POLICY "org_members_manage_owner" ON public.organization_members
  FOR ALL USING (public.is_org_owner(org_id))
  WITH CHECK (public.is_org_owner(org_id));

-- projects
CREATE POLICY "projects_select_member" ON public.projects
  FOR SELECT USING (public.is_org_member(org_id));
CREATE POLICY "projects_manage_owner" ON public.projects
  FOR ALL USING (public.is_org_owner(org_id))
  WITH CHECK (public.is_org_owner(org_id));

-- streams
CREATE POLICY "streams_select_member" ON public.streams
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = streams.project_id
        AND public.is_org_member(p.org_id)
    )
  );
CREATE POLICY "streams_update_member" ON public.streams
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = streams.project_id
        AND public.is_org_member(p.org_id)
    )
  );

-- drift_events
CREATE POLICY "drift_events_select_member" ON public.drift_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.streams s
      JOIN public.projects p ON p.id = s.project_id
      WHERE s.id = drift_events.stream_id
        AND public.is_org_member(p.org_id)
    )
  );
CREATE POLICY "drift_events_update_member" ON public.drift_events
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.streams s
      JOIN public.projects p ON p.id = s.project_id
      WHERE s.id = drift_events.stream_id
        AND public.is_org_member(p.org_id)
    )
  );

-- alert_channels
CREATE POLICY "alert_channels_select_member" ON public.alert_channels
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = alert_channels.project_id
        AND public.is_org_member(p.org_id)
    )
  );
CREATE POLICY "alert_channels_manage_owner" ON public.alert_channels
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = alert_channels.project_id
        AND public.is_org_owner(p.org_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = alert_channels.project_id
        AND public.is_org_owner(p.org_id)
    )
  );

-- alert_deliveries
CREATE POLICY "alert_deliveries_select_member" ON public.alert_deliveries
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.alert_channels c
      JOIN public.projects p ON p.id = c.project_id
      WHERE c.id = alert_deliveries.channel_id
        AND public.is_org_member(p.org_id)
    )
  );
