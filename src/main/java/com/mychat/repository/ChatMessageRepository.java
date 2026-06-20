package com.mychat.repository;

import java.sql.Date;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.mychat.domain.ChatMessage;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findByRoomId(Long roomId);

    List<ChatMessage> findByRoomIdAndCreatedAtBetween(
            Long roomId,
            LocalDateTime start,
            LocalDateTime end
    );

    @Query(value = """
        select distinct date(created_at)
        from chat_message
        where room_id = :roomId
        order by date(created_at)
    """, nativeQuery = true)
    List<Date> findDistinctHistoryDates(@Param("roomId") Long roomId);
}